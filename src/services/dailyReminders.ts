import { Platform } from 'react-native';
import type { AppLanguage } from '../types';

const REMINDER_ID = 'kidszone-daily-games-morning';
const CHANNEL = 'kidszone-daily-games';
const copy = {
  gu: { title: 'નવી રમતો આવી ગઈ!', body: 'આજની રમત રમવા તૈયાર છો?' },
  hi: { title: 'नए खेल आ गए!', body: 'आज के खेल खेलने के लिए तैयार हो?' },
  en: { title: 'New games are here!', body: 'Ready to play today’s games?' },
};

export const supportsDailyReminders = Platform.OS === 'android' || Platform.OS === 'ios';

export async function readDailyReminder() {
  if (!supportsDailyReminders) return false;
  const notifications = await import('expo-notifications');
  const permission = await notifications.getPermissionsAsync();
  if (!permission.granted) return false;
  return (await notifications.getAllScheduledNotificationsAsync()).some(item => item.identifier === REMINDER_ID);
}

export async function setDailyReminder(enabled: boolean, language: AppLanguage) {
  if (!supportsDailyReminders) return false;
  const notifications = await import('expo-notifications');
  if (!enabled) {
    await notifications.cancelScheduledNotificationAsync(REMINDER_ID);
    return false;
  }
  if (Platform.OS === 'android') {
    await notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Clevo Kids Daily Games',
      importance: notifications.AndroidImportance.DEFAULT,
    });
  }
  const permission = await notifications.getPermissionsAsync();
  if (!permission.granted && !permission.canAskAgain) return false;
  if (!permission.granted && !(await notifications.requestPermissionsAsync()).granted) return false;
  const scheduled = await notifications.getAllScheduledNotificationsAsync();
  if (!scheduled.some(item => item.identifier === REMINDER_ID)) {
    await notifications.scheduleNotificationAsync({
      identifier: REMINDER_ID,
      content: { ...copy[language], data: { kidszoneDailyReminder: true } },
      trigger: {
        type: notifications.SchedulableTriggerInputTypes.DAILY,
        hour: 8,
        minute: 0,
        ...(Platform.OS === 'android' ? { channelId: CHANNEL } : {}),
      },
    });
  }
  return true;
}

export async function listenForDailyReminder(onOpen: () => void, isActive: () => boolean) {
  if (!supportsDailyReminders) return;
  const notifications = await import('expo-notifications');
  if (!isActive()) return;
  const handle = (response: ReturnType<typeof notifications.getLastNotificationResponse>) => {
    if (!isActive() || !response?.notification.request.content.data?.kidszoneDailyReminder) return;
    notifications.clearLastNotificationResponse();
    onOpen();
  };
  const subscription = notifications.addNotificationResponseReceivedListener(handle);
  handle(notifications.getLastNotificationResponse());
  return () => subscription.remove();
}
