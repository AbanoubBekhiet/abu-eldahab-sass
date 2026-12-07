import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Activity,
  Banknote,
  BarChart3,
  Bell,
  BellRing,
  FolderTree,
  LogOut,
  Menu,
  Network,
  Package,
  ReceiptText,
  Search,
  Settings,
  ShieldAlert,
  ShoppingCart,
  Sliders,
  Sparkles,
  Store,
  Users,
  UserCog,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { NavLink, useNavigate } from 'react-router-dom';
import { Badge, Button } from '@/components/ui';
import {
  useAuthMe,
  useLogoutMutation,
  useStopImpersonationMutation,
} from '@/features/auth/hooks/useAuth';
import { apiRequest } from '@/lib/api';
import {
  getBrowserNotificationPermission,
  registerWebPushTokenIfConfigured,
  showBrowserNotification,
  subscribeForegroundFirebaseMessages,
} from '@/lib/firebaseMessaging';
import { formatNumber, formatRelativeTime } from '@/lib/format';
import { queryKeys } from '@/lib/queryKeys';
import { useUiStore } from '@/stores/uiStore';
import type { ApiResponse, StoreNotification } from '@/types/api';

interface NavItem {
  to: string;
  labelKey: string;
  icon: typeof Store;
  end?: boolean;
}

const SUPER_ADMIN_NAV: NavItem[] = [
  { to: '/admin', labelKey: 'nav.adminOverview', icon: BarChart3, end: true },
  { to: '/admin/tenants', labelKey: 'nav.adminTenants', icon: Store },
  { to: '/admin/rent-payments', labelKey: 'nav.adminRentPayments', icon: Banknote },
  { to: '/admin/orders', labelKey: 'nav.adminOrders', icon: ReceiptText },
  { to: '/admin/active-carts', labelKey: 'nav.adminActiveCarts', icon: ShoppingCart },
  { to: '/admin/audit-logs', labelKey: 'nav.adminAuditLogs', icon: Activity },
  { to: '/admin/settings', labelKey: 'nav.adminSettings', icon: Sliders },
];

function getMerchantNav(isOnboarded: boolean, isAdminOrImpersonating: boolean): NavItem[] {
  if (!isOnboarded) {
    return [
      { to: '/merchant/onboarding', labelKey: 'nav.merchantOnboarding', icon: Sparkles, end: true },
      { to: '/merchant/settings', labelKey: 'nav.merchantSettings', icon: Settings },
    ];
  }

  const items: NavItem[] = [
    { to: '/merchant', labelKey: 'nav.merchantOverview', icon: BarChart3, end: true },
    { to: '/merchant/orders', labelKey: 'nav.merchantOrders', icon: ReceiptText },
    { to: '/merchant/products', labelKey: 'nav.merchantProducts', icon: Package },
    { to: '/merchant/categories', labelKey: 'nav.merchantCategories', icon: FolderTree },
    { to: '/merchant/active-carts', labelKey: 'nav.merchantActiveCarts', icon: ShoppingCart },
    { to: '/merchant/customers', labelKey: 'nav.merchantCustomers', icon: Users },
  ];

  if (isAdminOrImpersonating) {
    items.push({ to: '/merchant/staff', labelKey: 'nav.merchantStaff', icon: UserCog });
    items.push({ to: '/merchant/settings', labelKey: 'nav.merchantSettings', icon: Settings });
  }

  return items;
}

export interface AppShellProps {
  title: string;
  subtitle?: string;
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  headerActions?: ReactNode;
  children: ReactNode;
}

export function AppShell({
  title,
  subtitle,
  searchValue = '',
  onSearchChange,
  searchPlaceholder,
  headerActions,
  children,
}: AppShellProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: user } = useAuthMe();
  const logoutMutation = useLogoutMutation();
  const stopImpersonation = useStopImpersonationMutation();
  const mobileSidebarOpen = useUiStore((s) => s.mobileSidebarOpen);
  const setMobileSidebarOpen = useUiStore((s) => s.setMobileSidebarOpen);
  const pushToast = useUiStore((s) => s.pushToast);
  const [notifOpen, setNotifOpen] = useState(false);
  const [browserPermission, setBrowserPermission] = useState(getBrowserNotificationPermission);
  const lastSeenNotifIdRef = useRef<number | null>(null);

  const isSuperAdminPortal = user?.role === 'super_admin' && !user.impersonating;
  const isMerchantOnboarded = Boolean(user?.tenant?.onboarded_at);
  const isMerchantAdminOrImpersonating =
    user?.role === 'merchant_admin' || Boolean(user?.impersonating);

  const navItems = isSuperAdminPortal
    ? SUPER_ADMIN_NAV
    : getMerchantNav(isMerchantOnboarded, isMerchantAdminOrImpersonating);

  const canFetchNotifs = Boolean(user) && (isSuperAdminPortal || isMerchantOnboarded);
  const notifQueryKey = isSuperAdminPortal
    ? queryKeys.admin.notifications
    : queryKeys.merchant.notifications;
  const notifEndpoint = isSuperAdminPortal ? '/admin/notifications' : '/merchant/notifications';
  const notifReadEndpoint = isSuperAdminPortal
    ? '/admin/notifications/read-all'
    : '/merchant/notifications/read-all';

  const { data: notificationsRes } = useQuery({
    queryKey: notifQueryKey,
    queryFn: () =>
      apiRequest<ApiResponse<StoreNotification[], { unread_count: number }>>(notifEndpoint),
    enabled: canFetchNotifs,
    refetchInterval: 8_000,
  });

  const markAllRead = useMutation({
    mutationFn: () => apiRequest<void>(notifReadEndpoint, { method: 'POST' }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: notifQueryKey });
    },
  });

  const notifications = notificationsRes?.data ?? [];
  const unreadCount = notificationsRes?.meta?.unread_count ?? 0;

  useEffect(() => {
    if (!user) {
      lastSeenNotifIdRef.current = null;
      return;
    }

    if (getBrowserNotificationPermission() === 'granted') {
      void registerWebPushTokenIfConfigured(false);
    }

    let unsubscribe: (() => void) | undefined;
    void subscribeForegroundFirebaseMessages((payload) => {
      const title = payload.notification?.title ?? 'إشعار جديد';
      const body = payload.notification?.body ?? '';
      pushToast({ tone: 'info', title, description: body });
      showBrowserNotification(title, body);
      void queryClient.invalidateQueries({ queryKey: notifQueryKey });
    }).then((fn) => {
      unsubscribe = fn;
    });

    return () => {
      unsubscribe?.();
    };
  }, [user, notifQueryKey, queryClient, pushToast]);

  useEffect(() => {
    const latest = notifications[0];
    if (!latest) return;
    if (lastSeenNotifIdRef.current === null) {
      lastSeenNotifIdRef.current = latest.id;
      return;
    }

    if (latest.id > lastSeenNotifIdRef.current) {
      lastSeenNotifIdRef.current = latest.id;
      if (!latest.is_read) {
        pushToast({ tone: 'info', title: latest.title, description: latest.body });
        showBrowserNotification(latest.title, latest.body);
      }
    }
  }, [notifications, pushToast]);

  const handleEnableBrowserNotifications = async () => {
    await registerWebPushTokenIfConfigured(true);
    setBrowserPermission(getBrowserNotificationPermission());
  };

  const brandName = isSuperAdminPortal
    ? t('common.brandName')
    : (user?.tenant?.app_name ?? t('common.brandName'));

  const portalSubtitle = isSuperAdminPortal
    ? t('common.superAdminSubtitle')
    : t('common.merchantSubtitle');

  const sidebarContent = (
    <div className="flex flex-col justify-between h-full">
      <div className="flex flex-col gap-6">
        {/* Brand Header */}
        <div className="flex items-center justify-between px-2 pt-1">
          <div className="flex items-center gap-3 min-w-0">
            {user?.tenant?.logo_thumb_url && !isSuperAdminPortal ? (
              <img
                src={user.tenant.logo_thumb_url}
                alt={brandName}
                className="w-10 h-10 rounded-md object-cover border border-outline-subtle shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-md bg-primary text-on-primary flex items-center justify-center shrink-0">
                {isSuperAdminPortal ? (
                  <Network className="w-5 h-5" aria-hidden="true" />
                ) : (
                  <Store className="w-5 h-5" aria-hidden="true" />
                )}
              </div>
            )}
            <div className="flex flex-col min-w-0">
              <span className="font-headline text-title-md text-on-surface truncate">
                {brandName}
              </span>
              <span className="font-body text-body-sm text-on-surface-subtle truncate">
                {portalSubtitle}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileSidebarOpen(false)}
            aria-label={t('common.cancel')}
            className="lg:hidden w-8 h-8 rounded-md border border-outline-subtle flex items-center justify-center text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav aria-label={portalSubtitle} className="flex flex-col gap-1">
          {navItems.map(({ to, labelKey, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setMobileSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3 py-2.5 rounded-md font-label text-label-lg transition-colors duration-state-change ${
                  isActive
                    ? 'bg-ice-surface border border-outline text-primary-deep'
                    : 'text-on-surface-muted hover:bg-surface hover:text-primary border border-transparent'
                }`
              }
            >
              <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="truncate">{t(labelKey)}</span>
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Actor Footer */}
      <div className="pt-4 border-t border-outline-subtle flex items-center justify-between gap-2 px-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-mint-surface text-on-mint-surface flex items-center justify-center font-headline text-title-sm shrink-0">
            {user?.name.charAt(0) ?? 'م'}
          </div>
          <div className="flex flex-col min-w-0">
            <span className="font-title text-title-sm text-on-surface truncate">
              {user?.name ?? ''}
            </span>
            <span className="font-body text-body-sm text-on-surface-subtle truncate">
              {user ? t(`roles.${user.role}`) : ''}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => logoutMutation.mutate()}
          aria-label={t('common.logout')}
          title={t('common.logout')}
          disabled={logoutMutation.isPending}
          className="w-9 h-9 rounded-md bg-surface border border-outline-subtle text-error hover:bg-error-container flex items-center justify-center transition-colors duration-state-change shrink-0 cursor-pointer"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-surface">
      {/* Audited Super Admin Impersonation Banner */}
      {user?.impersonating ? (
        <div
          role="status"
          className="sticky top-0 z-50 bg-warning-container text-on-warning-container border-b border-outline-subtle px-4 lg:px-6 py-2.5 flex items-center justify-between gap-3 flex-wrap"
        >
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-5 h-5 shrink-0" aria-hidden="true" />
            <span className="font-title text-title-sm">
              {t('impersonation.activeBanner')} {user.tenant?.app_name ?? ''}
            </span>
          </div>
          <Button
            size="sm"
            variant="primary"
            isLoading={stopImpersonation.isPending}
            onClick={() => stopImpersonation.mutate()}
          >
            {t('impersonation.exitButton')}
          </Button>
        </div>
      ) : null}

      <div className="flex flex-1 min-w-0">
        {/* Desktop Persistent RTL Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 bg-surface-card border-e border-outline-subtle p-4 sticky top-0 h-screen">
          {sidebarContent}
        </aside>

        {/* Mobile Drawer Sidebar */}
        {mobileSidebarOpen ? (
          <div
            className="fixed inset-0 z-50 lg:hidden flex bg-on-surface/40"
            onClick={() => setMobileSidebarOpen(false)}
          >
            <aside
              className="w-72 max-w-[85vw] bg-surface-card border-e border-outline-subtle h-full p-4"
              onClick={(e) => e.stopPropagation()}
            >
              {sidebarContent}
            </aside>
          </div>
        ) : null}

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Top Header */}
          <header className="sticky top-0 z-30 bg-surface-card border-b border-outline-subtle px-4 lg:px-6 py-3.5 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="فتح القائمة"
                className="lg:hidden w-10 h-10 rounded-md bg-surface border border-outline-subtle text-on-surface flex items-center justify-center cursor-pointer"
              >
                <Menu className="w-5 h-5" aria-hidden="true" />
              </button>
              <div className="flex flex-col min-w-0">
                <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-surface truncate">
                  {title}
                </h1>
                {subtitle ? (
                  <p className="font-body text-body-sm text-on-surface-subtle truncate">
                    {subtitle}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {onSearchChange ? (
                <div className="relative flex items-center w-60 sm:w-72">
                  <Search
                    aria-hidden="true"
                    className="w-4 h-4 text-on-surface-subtle absolute start-3 pointer-events-none"
                  />
                  <input
                    type="search"
                    value={searchValue}
                    onChange={(e) => onSearchChange(e.target.value)}
                    aria-label={searchPlaceholder ?? t('common.searchPlaceholder')}
                    placeholder={searchPlaceholder ?? t('common.searchPlaceholder')}
                    className="w-full bg-surface border border-outline-subtle rounded-md ps-9 pe-3 py-2 font-body text-body-md text-on-surface placeholder:text-on-surface-subtle focus:border-primary focus:ring-1 focus:ring-primary focus:outline-none"
                  />
                </div>
              ) : null}

              {headerActions}

              {canFetchNotifs ? (
                <div className="relative">
                  <button
                    type="button"
                    aria-label={t('common.notifications')}
                    onClick={() => setNotifOpen((prev) => !prev)}
                    className="relative w-10 h-10 rounded-full bg-surface border border-outline-subtle text-on-surface flex items-center justify-center hover:bg-ice-surface transition-colors duration-state-change cursor-pointer"
                  >
                    <Bell className="w-5 h-5" aria-hidden="true" />
                    {unreadCount > 0 ? (
                      <Badge variant="numeric" className="absolute -top-1 -end-1">
                        {formatNumber(unreadCount)}
                      </Badge>
                    ) : null}
                  </button>

                  {notifOpen ? (
                    <div className="absolute end-0 mt-2 w-80 bg-surface-card border border-outline-subtle rounded-lg shadow-elevated z-40 overflow-hidden">
                      <div className="px-4 py-3 border-b border-outline-subtle flex items-center justify-between gap-2 bg-surface">
                        <span className="font-title text-title-sm text-on-surface">
                          {t('common.notifications')}
                        </span>
                        <div className="flex items-center gap-2">
                          {browserPermission === 'default' ? (
                            <button
                              type="button"
                              onClick={() => void handleEnableBrowserNotifications()}
                              className="inline-flex items-center gap-1 font-label text-label-sm text-primary hover:underline cursor-pointer"
                            >
                              <BellRing className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>تنبيهات المتصفح</span>
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => markAllRead.mutate()}
                            className="font-label text-label-sm text-secondary hover:underline cursor-pointer"
                          >
                            {t('common.markAllRead')}
                          </button>
                        </div>
                      </div>
                      <div className="divide-y divide-outline-subtle max-h-72 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="p-4 font-body text-body-sm text-on-surface-subtle text-center">
                            {t('common.noNotifications')}
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                setNotifOpen(false);
                                if (n.data?.order_id) {
                                  navigate(
                                    isSuperAdminPortal ? '/admin/orders' : '/merchant/orders',
                                  );
                                }
                              }}
                              className={`w-full text-start p-3 flex flex-col gap-1 hover:bg-surface/80 transition-colors cursor-pointer ${
                                n.is_read ? 'bg-surface-card' : 'bg-ice-surface/50'
                              }`}
                            >
                              <span className="font-title text-title-sm text-on-surface">
                                {n.title}
                              </span>
                              {n.tenant_name ? (
                                <span className="font-label text-label-sm text-primary">
                                  {n.tenant_name}
                                </span>
                              ) : null}
                              <span className="font-body text-body-sm text-on-surface-muted">
                                {n.body}
                              </span>
                              <span className="font-body text-body-sm text-on-surface-subtle">
                                {formatRelativeTime(n.created_at)}
                              </span>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </header>

          {/* Main Content */}
          <main className="p-4 lg:p-6 flex-1 flex flex-col gap-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
