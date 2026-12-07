import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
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

export async function registerForPushNotificationsAsync(): Promise<RegisteredDeviceToken[]> {
  if (Platform.OS === 'web') {
    return [];
  }

  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('orders', {
        name: 'تحديثات الطلبات',
        importance: 4 as Parameters<typeof Notifications.setNotificationChannelAsync>[1]['importance'],
      });
    }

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

    // Try Expo push token as well
    try {
      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
      const expoToken = await Notifications.getExpoPushTokenAsync(
        projectId ? { projectId } : undefined,
      );
      if (typeof expoToken?.data === 'string' && expoToken.data.trim() !== '') {
        collected.push({
          token: expoToken.data,
          platform,
          tokenType: 'expo',
        });
      }
    } catch {
      // Ignore if EAS projectId is unavailable
    }

    return collected;
  } catch {
    return [];
  }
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
        sound: 'default',
        data: (data ?? {}) as Record<string, unknown>,
      },
      trigger: null,
    });
  } catch {
    // Ignore unsupported runtime errors
  }
}
