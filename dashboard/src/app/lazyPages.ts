import { lazy } from 'react';

export const LoginPage = lazy(() =>
  import('@/features/auth/pages/LoginPage').then((m) => ({ default: m.LoginPage })),
);

export const SectionShellPage = lazy(() =>
  import('@/features/shared/SectionShellPage').then((m) => ({ default: m.SectionShellPage })),
);
