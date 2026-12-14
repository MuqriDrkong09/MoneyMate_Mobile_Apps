import { StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import { BalanceCard, Screen, SectionHeader, TransactionCard } from '@/components';
import { APP_NAME } from '@/constants/app';
import { demoTransactions } from '@/features/transactions/data/demoTransactions';
import { useResponsiveLayout } from '@/hooks';
import { spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';

interface HomeScreenViewProps {
  displayName: string;
  currency: SupportedCurrency;
  balance?: number;
  trendPercent?: number;
}

export function HomeScreenView({
  displayName,
  currency,
  balance = 12840.55,
  trendPercent = 4.2,
}: HomeScreenViewProps) {
  const theme = useTheme();
  const { sectionGap } = useResponsiveLayout();
  const recent = demoTransactions.slice(0, 4);

  return (
    <Screen scrollable>
      <Text variant="headlineMedium" style={styles.brand}>
        {APP_NAME}
      </Text>
      <Text variant="bodyLarge" style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
        Welcome back, {displayName}
      </Text>

      <BalanceCard
        balance={balance}
        currency={currency}
        trendPercent={trendPercent}
        subtitle="Across checking and savings"
      />

      <View style={{ marginTop: sectionGap }}>
        <SectionHeader
          title="Recent activity"
          actionLabel="See all"
          onActionPress={() => undefined}
        />
        <View style={styles.list}>
          {recent.map((tx) => (
            <TransactionCard
              key={tx.id}
              title={tx.title}
              category={tx.category}
              amount={tx.amount}
              type={tx.type}
              dateLabel={tx.dateLabel}
              currency={currency}
              icon={tx.icon}
            />
          ))}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: {
    marginBottom: spacing.xs,
  },
  subtitle: {
    marginBottom: spacing.xxl,
  },
  list: {
    gap: spacing.sm,
  },
});
