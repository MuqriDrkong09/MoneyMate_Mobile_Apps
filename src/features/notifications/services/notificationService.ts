import { Platform } from 'react-native';

import {
  defaultNotificationPreferences,
  type NotificationPreferences,
} from '@/features/notifications/types';
import { supabase } from '@/services/supabase/client';
import { mapDatabaseError } from '@/services/supabase/errors';
import { toAppError } from '@/utils/errors';

export const notificationQueryKeys = {
  all: ['notification-preferences'] as const,
  detail: (userId: string) => [...notificationQueryKeys.all, userId] as const,
};

export async function getNotificationPreferences(userId: string): Promise<NotificationPreferences> {
  const { data, error } = await supabase
    .from('notification_preferences')
    .select('budget_alerts, recurring_reminders, monthly_summary')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw toAppError(mapDatabaseError(error, 'Unable to load notification settings.'));
  }

  return data ?? defaultNotificationPreferences;
}

export async function updateNotificationPreferences(
  userId: string,
  preferences: NotificationPreferences,
): Promise<NotificationPreferences> {
  const { data, error } = await supabase
    .from('notification_preferences')
    .upsert({ user_id: userId, ...preferences })
    .select('budget_alerts, recurring_reminders, monthly_summary')
    .single();

  if (error) {
    throw toAppError(mapDatabaseError(error, 'Unable to update notification settings.'));
  }

  return data;
}

export async function deliverMyNotifications() {
  const { error: enqueueError } = await supabase.rpc('enqueue_my_finance_notifications');
  if (enqueueError && enqueueError.code !== 'PGRST202') {
    throw toAppError(mapDatabaseError(enqueueError, 'Unable to prepare notifications.'));
  }

  const { data, error } = await supabase
    .from('notification_outbox')
    .select('id, title, body')
    .is('sent_at', null)
    .order('created_at', { ascending: true })
    .limit(10);

  if (error || !data?.length || Platform.OS === 'web') {
    return;
  }

  const Notifications = await import('expo-notifications');
  for (const item of data) {
    await Notifications.scheduleNotificationAsync({
      content: { title: item.title, body: item.body },
      trigger: null,
    });
    await supabase
      .from('notification_outbox')
      .update({ sent_at: new Date().toISOString() })
      .eq('id', item.id)
      .is('sent_at', null);
  }
}

export async function registerPushToken(userId: string) {
  if (Platform.OS === 'web') {
    return;
  }

  try {
    const Notifications = await import('expo-notifications');
    const Constants = await import('expo-constants');
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('finance', {
        name: 'Finance alerts',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    const next =
      current.status === 'granted' ? current : await Notifications.requestPermissionsAsync();
    if (next.status !== 'granted') {
      return;
    }
    const projectId =
      Constants.default.expoConfig?.extra?.eas?.projectId ?? Constants.default.easConfig?.projectId;
    if (!projectId || projectId === 'moneymate-local') {
      return;
    }
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await supabase
      .from('push_tokens')
      .upsert({ user_id: userId, token, platform: Platform.OS }, { onConflict: 'user_id,token' });
  } catch {
    // Push registration is optional. Local delivery and the server outbox still work.
  }
}
