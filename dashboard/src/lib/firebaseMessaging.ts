import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getMessaging,
  getToken,
  isSupported,
  onMessage,
  type MessagePayload,
} from 'firebase/messaging';
import { apiRequest } from '@/lib/api';

function getFirebaseConfig() {
  const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY as string | undefined)?.trim() ?? '';
  const authDomain =
    (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN as string | undefined)?.trim() ?? '';
  const projectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID as string | undefined)?.trim() ?? '';
  const storageBucket =
    (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET as string | undefined)?.trim() ?? '';
  const messagingSenderId =
    (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID as string | undefined)?.trim() ?? '';
  const appId = (import.meta.env.VITE_FIREBASE_APP_ID as string | undefined)?.trim() ?? '';

  if (!apiKey || !projectId || !appId || !messagingSenderId) {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket,
    messagingSenderId,
    appId,
  };
}

let cachedApp: FirebaseApp | null = null;

function getFirebaseApp(): FirebaseApp | null {
  if (cachedApp) return cachedApp;
  const config = getFirebaseConfig();
  if (!config) return null;

  const existing = getApps();
  cachedApp = existing[0] ?? initializeApp(config);
  return cachedApp;
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function showBrowserNotification(title: string, body: string): void {
  if (getBrowserNotificationPermission() !== 'granted') return;
  try {
    new Notification(title, {
      body,
      dir: 'rtl',
      lang: 'ar',
      icon: '/app-logo.png',
      badge: '/favicon.png',
    });
  } catch {
    // Ignore restricted notification contexts (e.g. headless / Vitest)
  }
}

export async function registerWebPushTokenIfConfigured(
  requestPermission = false,
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }

  let permission = Notification.permission;
  if (permission === 'default' && requestPermission) {
    permission = await Notification.requestPermission();
  }

  if (permission !== 'granted') {
    return false;
  }

  const app = getFirebaseApp();
  const vapidKey = (import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined)?.trim();
  if (!app || !vapidKey || !('serviceWorker' in navigator)) {
    return true;
  }

  try {
    const supported = await isSupported();
    if (!supported) return true;

    const registration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const messaging = getMessaging(app);
    const fcmToken = await getToken(messaging, {
      vapidKey,
      serviceWorkerRegistration: registration,
    });

    if (fcmToken) {
      await apiRequest('/auth/push-tokens', {
        method: 'POST',
        body: {
          token: fcmToken,
          platform: 'web',
          token_type: 'fcm',
        },
      });
    }
  } catch {
    // Browser notifications remain active via foreground polling even if VAPID push fails
  }

  return true;
}

export async function subscribeForegroundFirebaseMessages(
  callback: (payload: MessagePayload) => void,
): Promise<() => void> {
  if (typeof window === 'undefined') return () => undefined;
  const app = getFirebaseApp();
  if (!app) return () => undefined;

  try {
    const supported = await isSupported();
    if (!supported) return () => undefined;

    const messaging = getMessaging(app);
    return onMessage(messaging, callback);
  } catch {
    return () => undefined;
  }
}
