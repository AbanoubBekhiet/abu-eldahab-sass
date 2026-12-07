import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { unregisterManagementPushTokenApi } from '@/api/managementApi';

const activeRegisteredPushTokens = new Set<string>();

if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });
  } catch {
    // Ignore notification handler registration failures on unsupported runtimes
  }
}

export interface RegisteredDeviceToken {
  token: string;
  platform: 'ios' | 'android';
  tokenType: 'expo' | 'fcm';
}

export const NOTIFICATION_CHANNEL_ID = 'orders_v4';

export async function ensureAndroidNotificationChannelAsync(): Promise<void> {
  if (Platform.OS !== 'android') {
    return;
  }
  try {
    await Notifications.deleteNotificationChannelAsync('orders').catch(() => undefined);
    await Notifications.deleteNotificationChannelAsync('orders_v2').catch(() => undefined);
    await Notifications.deleteNotificationChannelAsync('orders_v3').catch(() => undefined);
    // Omit `sound` so AndroidXNotificationsChannelManager uses Settings.System.DEFAULT_NOTIFICATION_URI cleanly.
    await Notifications.setNotificationChannelAsync(NOTIFICATION_CHANNEL_ID, {
      name: 'تحديثات الطلبات والعروض',
      // AndroidImportance.HIGH in expo-notifications equals 6.
      importance: 6 as Parameters<typeof Notifications.setNotificationChannelAsync>[1]['importance'],
      vibrationPattern: [0, 250, 250, 250],
      enableVibrate: true,
    });
  } catch {
    // Ignore channel setup failures on unsupported runtimes
  }
}

export async function registerForPushNotificationsAsync(): Promise<RegisteredDeviceToken[]> {
  if (Platform.OS === 'web') {
    return [];
  }

  try {
    await ensureAndroidNotificationChannelAsync();

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return [];
    }

    const platform: 'ios' | 'android' = Platform.OS === 'ios' ? 'ios' : 'android';
    const collected: RegisteredDeviceToken[] = [];

    // Try native FCM/APNs device push token (used with Firebase google-services.json)
    try {
      const deviceToken = await Notifications.getDevicePushTokenAsync();
      if (typeof deviceToken?.data === 'string' && deviceToken.data.trim() !== '') {
        collected.push({
          token: deviceToken.data,
          platform,
          tokenType: 'fcm',
        });
      }
    } catch {
      // Simulator / Expo Go fallback below
    }

    // Only fetch Expo push token as a fallback when no native FCM/APNs device token was obtained
    if (collected.length === 0) {
      try {
        const projectId =
          Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
        if (projectId) {
          const expoToken = await Notifications.getExpoPushTokenAsync({ projectId });
          if (typeof expoToken?.data === 'string' && expoToken.data.trim() !== '') {
            collected.push({
              token: expoToken.data,
              platform,
              tokenType: 'expo',
            });
          }
        }
      } catch {
        // Ignore Expo push token failures
      }
    }

    for (const item of collected) {
      activeRegisteredPushTokens.add(item.token);
    }

    return collected;
  } catch {
    return [];
  }
}

export async function unregisterDevicePushTokensAsync(): Promise<void> {
  if (Platform.OS === 'web') {
    return;
  }

  const tokensToRemove = new Set<string>(activeRegisteredPushTokens);
  if (tokensToRemove.size === 0) {
    try {
      const deviceToken = await Notifications.getDevicePushTokenAsync();
      if (typeof deviceToken?.data === 'string' && deviceToken.data.trim() !== '') {
        tokensToRemove.add(deviceToken.data);
      }
    } catch {
      // Ignore unavailable device token
    }
  }

  for (const token of tokensToRemove) {
    try {
      await unregisterManagementPushTokenApi(token);
    } catch {
      // Ignore network errors while logging out
    }
  }
  activeRegisteredPushTokens.clear();
}

export async function presentLocalNotification(
  title: string,
  body: string,
  data?: Record<string, unknown> | null,
): Promise<void> {
  if (Platform.OS === 'web') {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(title, { body, dir: 'rtl', lang: 'ar' });
      } catch {
        // Ignore browser notification failure
      }
    }
    return;
  }

  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        sound: true,
        data: (data ?? {}) as Record<string, unknown>,
      },
      trigger: Platform.OS === 'android' ? { channelId: NOTIFICATION_CHANNEL_ID } : null,
    });
  } catch {
    // Ignore unsupported runtime errors
  }
}
