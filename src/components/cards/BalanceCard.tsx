import { StyleSheet } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';

import { spacing } from '@/constants/spacing';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

interface BalanceCardProps {
  balance: number;
  currency?: SupportedCurrency;
  subtitle?: string;
}

export function BalanceCard({
  balance,
  currency = 'MYR',
  subtitle = 'Your accounts and transactions will appear here after you add them.',
}: BalanceCardProps) {
  const theme = useTheme();

  return (
    <Card style={styles.card} mode="elevated">
      <Card.Content>
        <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
          Current balance
        </Text>
        <Text variant="displaySmall" style={styles.balance}>
          {formatCurrency(balance, currency)}
        </Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
          {subtitle}
        </Text>
      </Card.Content>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
  },
  balance: {
    marginVertical: spacing.sm,
    fontWeight: '700',
  },
});
