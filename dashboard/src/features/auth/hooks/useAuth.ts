import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { ApiError } from '@/lib/api';
import { queryKeys } from '@/lib/queryKeys';
import { applyTenantThemeColors } from '@/lib/theme';
import { useUiStore } from '@/stores/uiStore';
import type { AuthUser } from '@/types/api';
import {
  fetchMeRequest,
  loginRequest,
  logoutRequest,
  stopImpersonationRequest,
  type LoginPayload,
} from '../api/authApi';

export function resolveHomeRoute(user: AuthUser): string {
  if (user.role === 'super_admin' && !user.impersonating) {
    return '/admin';
  }
  if (user.tenant && !user.tenant.onboarded_at) {
    return '/merchant/onboarding';
  }
  return '/merchant';
}

export function useAuthMe() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: async () => {
      try {
        return await fetchMeRequest();
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          return null;
        }
        throw err;
      }
    },
    staleTime: 60_000,
    retry: false,
  });

  useEffect(() => {
    const onTenantSuspended = () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
    };
    window.addEventListener('tatbeky:tenant-suspended', onTenantSuspended);
    return () => window.removeEventListener('tatbeky:tenant-suspended', onTenantSuspended);
  }, [queryClient]);

  useEffect(() => {
    const user = query.data;
    if (!user) {
      applyTenantThemeColors(null);
      return;
    }

    if (user.role === 'super_admin' && !user.impersonating) {
      applyTenantThemeColors(null);
      return;
    }

    applyTenantThemeColors(user.tenant?.colors ?? null);
  }, [query.data]);

  return query;
}

export function useLoginMutation() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pushToast = useUiStore((s) => s.pushToast);
  const { t } = useTranslation();

  return useMutation({
    mutationFn: (payload: LoginPayload) => loginRequest(payload),
    onSuccess: (user) => {
      queryClient.setQueryData(queryKeys.auth.me, user);
      pushToast({ title: t('auth.loginSuccess'), tone: 'success' });
      navigate(resolveHomeRoute(user), { replace: true });
    },
    onError: (err) => {
      const message = err instanceof Error ? err.message : 'تعذر تسجيل الدخول';
      pushToast({ title: 'فشل تسجيل الدخول', description: message, tone: 'error' });
    },
  });
}

export function useLogoutMutation() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pushToast = useUiStore((s) => s.pushToast);
  const { t } = useTranslation();

  return useMutation({
    mutationFn: logoutRequest,
    onSuccess: () => {
      queryClient.setQueryData(queryKeys.auth.me, null);
      queryClient.clear();
      applyTenantThemeColors(null);
      pushToast({ title: t('auth.logoutSuccess'), tone: 'info' });
      navigate('/login', { replace: true });
    },
  });
}

export function useStopImpersonationMutation() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const pushToast = useUiStore((s) => s.pushToast);
  const { t } = useTranslation();

  return useMutation({
    mutationFn: stopImpersonationRequest,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
      applyTenantThemeColors(null);
      pushToast({ title: t('impersonation.exitedToast'), tone: 'success' });
      navigate('/admin/tenants', { replace: true });
    },
  });
}
