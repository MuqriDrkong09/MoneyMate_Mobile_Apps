export interface NotificationPreferences {
  budget_alerts: boolean;
  recurring_reminders: boolean;
  monthly_summary: boolean;
}

export const defaultNotificationPreferences: NotificationPreferences = {
  budget_alerts: true,
  recurring_reminders: true,
  monthly_summary: true,
};
