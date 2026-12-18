import {
  defaultNotificationPreferences,
  type NotificationPreferences,
} from '@/features/notifications/types';

const PREFERENCE_KEYS = ['budget_alerts', 'recurring_reminders', 'monthly_summary'] as const;

describe('defaultNotificationPreferences', () => {
  it('enables every notification preference', () => {
    const preferences: NotificationPreferences = defaultNotificationPreferences;

    expect(preferences).toEqual({
      budget_alerts: true,
      recurring_reminders: true,
      monthly_summary: true,
    });
    expect(Object.keys(preferences).sort()).toEqual([...PREFERENCE_KEYS].sort());
    for (const key of PREFERENCE_KEYS) {
      expect(preferences[key]).toBe(true);
    }
  });

  it('can be copied without changing the shared default', () => {
    const copy: NotificationPreferences = {
      ...defaultNotificationPreferences,
      budget_alerts: false,
      recurring_reminders: false,
      monthly_summary: false,
    };

    expect(copy).toEqual({
      budget_alerts: false,
      recurring_reminders: false,
      monthly_summary: false,
    });
    expect(defaultNotificationPreferences).toEqual({
      budget_alerts: true,
      recurring_reminders: true,
      monthly_summary: true,
    });
    expect(defaultNotificationPreferences).not.toBe(copy);
  });
});
