import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Chip, Text } from 'react-native-paper';

import {
  AppTextInput,
  EmptyState,
  Screen,
  SectionHeader,
  SkeletonCard,
  TransactionCard,
} from '@/components';
import { demoTransactions } from '@/features/transactions/data/demoTransactions';
import type { TransactionType } from '@/components/cards';
import { spacing, uiIcons } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';

type FilterKey = 'all' | TransactionType;

interface TransactionsScreenViewProps {
  currency: SupportedCurrency;
  isLoading?: boolean;
}

export function TransactionsScreenView({
  currency,
  isLoading = false,
}: TransactionsScreenViewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterKey>('all');

  const filtered = useMemo(() => {
    return demoTransactions.filter((tx) => {
      const matchesFilter = filter === 'all' || tx.type === filter;
      const q = query.trim().toLowerCase();
      const matchesQuery =
        !q || tx.title.toLowerCase().includes(q) || tx.category.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [filter, query]);

  return (
    <Screen scrollable>
      <Text variant="headlineSmall" style={styles.title}>
        Transactions
      </Text>

      <AppTextInput
        label="Search"
        value={query}
        onChangeText={setQuery}
        leftIcon={uiIcons.search}
        placeholder="Merchant or category"
      />

      <View style={styles.chips}>
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'income', label: 'Income' },
            { key: 'expense', label: 'Expense' },
          ] as const
        ).map((item) => (
          <Chip
            key={item.key}
            selected={filter === item.key}
            onPress={() => setFilter(item.key)}
            showSelectedOverlay
            compact
          >
            {item.label}
          </Chip>
        ))}
      </View>

      <SectionHeader title="This week" />

      {isLoading ? (
        <View style={styles.list}>
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </View>
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No transactions found"
          description="Try another search or filter."
          icon="magnify-close"
        />
      ) : (
        <View style={styles.list}>
          {filtered.map((tx) => (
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
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  title: {
    marginBottom: spacing.lg,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.xl,
  },
  list: {
    gap: spacing.sm,
  },
});
