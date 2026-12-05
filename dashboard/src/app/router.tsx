import { createBrowserRouter } from 'react-router-dom';
import { GuestOnlyRoute, HomeRedirect, ProtectedRoute, RouteSuspense } from './guards';
import { LoginPage, SectionShellPage } from './lazyPages';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <HomeRedirect />,
  },
  {
    path: '/login',
    element: (
      <RouteSuspense>
        <GuestOnlyRoute>
          <LoginPage />
        </GuestOnlyRoute>
      </RouteSuspense>
    ),
  },
  // Merchant Portal Routes
  {
    path: '/merchant/onboarding',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="merchant" allowedRoles={['merchant_admin']}>
          <SectionShellPage
            title="إعداد التطبيق الأولي"
            subtitle="خطوة واحدة لإطلاق هوية متجرك (الأيقونة، الاسم، الألوان، بيانات التواصل)"
            description="جاهز لبناء معالج الإعداد الأولي (Onboarding Wizard) في المرحلة الثالثة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <SectionShellPage
            title="لوحة التحكم"
            subtitle="نظرة عامة على أداء المتجر والمبيعات والطلبات"
            description="جاهز لبناء لوحة المؤشرات والرسوم البيانية في المرحلة الثالثة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/categories',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <SectionShellPage
            title="إدارة الأقسام"
            subtitle="أقسام متداخلة وقابلة لإعادة الترتيب"
            description="جاهز لبناء شاشة إدارة الأقسام في المرحلة الثالثة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/products',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <SectionShellPage
            title="إدارة المنتجات والمخزون"
            subtitle="المنتجات، الصور، المتغيرات، الأسعار، والمخزون"
            description="جاهز لبناء شاشة إدارة المنتجات في المرحلة الثالثة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/orders',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <SectionShellPage
            title="إدارة الطلبات"
            subtitle="متابعة وتحديث حالات الطلبات"
            description="جاهز لبناء شاشة إدارة الطلبات في المرحلة الرابعة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/active-carts',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <SectionShellPage
            title="السلات النشطة"
            subtitle="متابعة سلات التسوق المفتوحة للعملاء"
            description="جاهز لبناء شاشة السلات النشطة في المرحلة الرابعة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/customers',
    element: (
      <RouteSuspense>
        <ProtectedRoute
          portal="merchant"
          allowedRoles={['merchant_admin', 'staff']}
          requireOnboarded
        >
          <SectionShellPage
            title="إدارة العملاء"
            subtitle="قاعدة عملاء المتجر وسجل طلباتهم"
            description="جاهز لبناء شاشة العملاء في المرحلة الثالثة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/staff',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="merchant" allowedRoles={['merchant_admin']} requireOnboarded>
          <SectionShellPage
            title="فريق العمل"
            subtitle="إدارة حسابات الموظفين وصلاحيات التشغيل"
            description="جاهز لبناء شاشة إدارة الموظفين في المرحلة الثالثة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/merchant/settings',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="merchant" allowedRoles={['merchant_admin']}>
          <SectionShellPage
            title="إعدادات التطبيق"
            subtitle="الهوية البصرية، بيانات التواصل، ساعات العمل، ورسوم التوصيل"
            description="جاهز لبناء شاشة إعدادات التطبيق في المرحلة الثالثة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  // Super Admin Portal Routes
  {
    path: '/admin',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <SectionShellPage
            title="نظرة عامة على المنصة"
            subtitle="متابعة التجار والإيرادات والطلبات النشطة"
            description="جاهز لبناء شاشة التحليلات العامة للمشرف العام في المرحلة الرابعة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/tenants',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <SectionShellPage
            title="إدارة التجار والمتاجر"
            subtitle="إنشاء التجار، تفعيلهم، إيقافهم، والانتحال المُسجَّل"
            description="جاهز لبناء شاشة إدارة التجار في المرحلة الرابعة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/orders',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <SectionShellPage
            title="طلبات المنصة (قراءة فقط)"
            subtitle="عرض الطلبات عبر جميع المتاجر"
            description="جاهز لبناء شاشة طلبات المنصة في المرحلة الرابعة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/active-carts',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <SectionShellPage
            title="السلات النشطة بالمنصة (قراءة فقط)"
            subtitle="عرض السلات النشطة عبر جميع المتاجر"
            description="جاهز لبناء شاشة السلات النشطة للمشرف العام في المرحلة الرابعة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/audit-logs',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <SectionShellPage
            title="سجل التدقيق"
            subtitle="تتبع إجراءات المشرف العام وجلسات الانتحال"
            description="جاهز لبناء شاشة سجل التدقيق في المرحلة الرابعة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '/admin/settings',
    element: (
      <RouteSuspense>
        <ProtectedRoute portal="admin" allowedRoles={['super_admin']}>
          <SectionShellPage
            title="إعدادات المنصة"
            subtitle="الإعدادات العامة للمنصة"
            description="جاهز لبناء شاشة إعدادات المنصة في المرحلة الرابعة."
          />
        </ProtectedRoute>
      </RouteSuspense>
    ),
  },
  {
    path: '*',
    element: <HomeRedirect />,
  },
]);
