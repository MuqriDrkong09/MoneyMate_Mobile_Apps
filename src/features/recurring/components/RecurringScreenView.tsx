import { type Href, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Card, Text, useTheme } from 'react-native-paper';

import { EmptyState, ErrorState, Screen, Skeleton } from '@/components';
import {
  useDeleteRecurring,
  useRecurringList,
  useToggleRecurring,
} from '@/features/recurring/hooks/useRecurring';
import { radii, spacing } from '@/theme';
import { formatCurrency } from '@/utils/currency';
import { getErrorMessage } from '@/utils/errors';
import type { SupportedCurrency } from '@/types/currency';

interface RecurringScreenViewProps {
  currency: SupportedCurrency;
}

export function RecurringScreenView({ currency }: RecurringScreenViewProps) {
  const theme = useTheme();
  const query = useRecurringList();
  const toggle = useToggleRecurring();
  const remove = useDeleteRecurring();

  if (query.isError) {
    return (
      <Screen>
        <ErrorState
          title="Couldn't load recurring transactions"
          message={getErrorMessage(
            query.error,
            'Apply the latest database migration, then try again.',
          )}
          onRetry={() => {
            void query.refetch();
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      scrollable
      refreshing={query.isRefetching}
      onRefresh={() => {
        void query.refetch();
      }}
    >
      <Text variant="headlineSmall" style={styles.title}>
        Recurring
      </Text>
      <Text
        variant="bodyMedium"
        style={{ color: theme.colors.onSurfaceVariant, marginBottom: spacing.lg }}
      >
        Daily, weekly, monthly, and yearly items are created by the database, even when the app is
        closed.
      </Text>
      <Button
        mode="contained"
        onPress={() => router.push('/recurring/new' as Href)}
        style={styles.add}
      >
        Add recurring
      </Button>
      {query.isLoading ? (
        <Skeleton height={120} borderRadius={radii.lg} />
      ) : (query.data ?? []).length === 0 ? (
        <EmptyState
          title="No recurring transactions"
          description="Add rent, salary, or a subscription so it posts on schedule."
        />
      ) : (
        (query.data ?? []).map((item) => (
          <Card key={item.id} style={styles.card}>
            <Card.Content>
              <Text variant="titleMedium">{item.title}</Text>
              <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
                {item.frequency} · {item.category_name} · {formatCurrency(item.amount, currency)}
              </Text>
              <Text variant="bodySmall" style={{ color: theme.colors.onSurfaceVariant }}>
                Starts {item.start_date}
                {item.end_date ? ` · ends ${item.end_date}` : ' · no end date'} · next{' '}
                {item.next_run_at.slice(0, 10)}
              </Text>
              <View style={styles.actions}>
                <Button
                  compact
                  onPress={() => toggle.mutate({ id: item.id, isActive: !item.is_active })}
                >
                  {item.is_active ? 'Pause' : 'Resume'}
                </Button>
                <Button compact onPress={() => remove.mutate(item.id)}>
                  Delete
                </Button>
              </View>
            </Card.Content>
          </Card>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    marginBottom: spacing.sm,
  },
  add: {
    marginBottom: spacing.lg,
    alignSelf: 'flex-start',
  },
  card: {
    borderRadius: radii.lg,
    marginBottom: spacing.md,
  },
  actions: {
    flexDirection: 'row',
    marginTop: spacing.sm,
  },
});
