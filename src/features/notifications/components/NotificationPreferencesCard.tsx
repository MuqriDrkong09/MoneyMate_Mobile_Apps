import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';
import { Switch, Text, useTheme } from 'react-native-paper';

import { useAuth } from '@/features/auth';
import {
  getNotificationPreferences,
  notificationQueryKeys,
  updateNotificationPreferences,
} from '@/features/notifications/services/notificationService';
import type { NotificationPreferences } from '@/features/notifications/types';
import { radii, spacing } from '@/theme';

const OPTIONS: { key: keyof NotificationPreferences; label: string; description: string }[] = [
  {
    key: 'budget_alerts',
    label: 'Budget alerts',
    description: 'Approaching a limit or exceeding a budget',
  },
  {
    key: 'recurring_reminders',
    label: 'Recurring expenses',
    description: 'Reminders for upcoming scheduled expenses',
  },
  {
    key: 'monthly_summary',
    label: 'Monthly summary',
    description: 'A summary of the previous month',
  },
];

export function NotificationPreferencesCard() {
  const theme = useTheme();
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: notificationQueryKeys.detail(userId),
    queryFn: () => getNotificationPreferences(userId),
    enabled: Boolean(userId),
  });
  const mutation = useMutation({
    mutationFn: (preferences: NotificationPreferences) =>
      updateNotificationPreferences(userId, preferences),
    onSuccess: (preferences) => {
      queryClient.setQueryData(notificationQueryKeys.detail(userId), preferences);
    },
  });

  if (!query.data) {
    return null;
  }

  return (
    <View style={[styles.card, { backgroundColor: theme.colors.elevation.level1 }]}>
      <Text variant="titleMedium">Notifications</Text>
      {OPTIONS.map((option) => (
        <View key={option.key} style={styles.row}>
          <View style={styles.copy}>
            <Text variant="bodyLarge">{option.label}</Text>
            <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
              {option.description}
            </Text>
          </View>
          <Switch
            value={query.data[option.key]}
            disabled={mutation.isPending}
            onValueChange={(value) => {
              mutation.mutate({ ...query.data!, [option.key]: value });
            }}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    gap: spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  copy: {
    flex: 1,
  },
});
