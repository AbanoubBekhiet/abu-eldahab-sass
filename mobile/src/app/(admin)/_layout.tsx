import { Redirect, Stack } from 'expo-router';
import { useSessionStore } from '@/stores/sessionStore';

export default function AdminRootLayout() {
  const token = useSessionStore((s) => s.token);
  const user = useSessionStore((s) => s.user);

  if (!token || !user) {
    return <Redirect href="/(auth)/login" />;
  }

  if (user.role !== 'super_admin' || user.impersonating) {
    if (user.role === 'customer') {
      return <Redirect href="/(tabs)" />;
    }
    return <Redirect href="/(merchant)/(tabs)" />;
  }

  return <Stack screenOptions={{ headerShown: false, animation: 'fade' }} />;
}
