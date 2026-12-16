import { type Href, router } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Chip, FAB, Text, useTheme } from 'react-native-paper';

import {
  AppTextInput,
  DatePickerField,
  EmptyState,
  ErrorState,
  Screen,
  SectionHeader,
  SkeletonCard,
  TransactionCard,
} from '@/components';
import { SyncStatusBanner } from '@/features/offline/components/SyncStatusBanner';
import { useCategories, useTransactionsList } from '@/features/transactions/hooks/useTransactions';
import { useTransactionFiltersStore } from '@/features/transactions/stores/transactionFiltersStore';
import { radii, spacing, uiIcons } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatRelativeDate, parseDateOnlyString } from '@/utils/date';
import { getErrorMessage } from '@/utils/errors';

interface TransactionsScreenViewProps {
  currency: SupportedCurrency;
}

export function TransactionsScreenView({ currency }: TransactionsScreenViewProps) {
  const theme = useTheme();
  const { transactions, isLoading, isError, error, isRefetching, refetch, filters } =
    useTransactionsList();

  const setSearch = useTransactionFiltersStore((state) => state.setSearch);
  const setType = useTransactionFiltersStore((state) => state.setType);
  const setCategoryId = useTransactionFiltersStore((state) => state.setCategoryId);
  const setDateFrom = useTransactionFiltersStore((state) => state.setDateFrom);
  const setDateTo = useTransactionFiltersStore((state) => state.setDateTo);
  const setSort = useTransactionFiltersStore((state) => state.setSort);
  const resetFilters = useTransactionFiltersStore((state) => state.resetFilters);

  const categoryType = filters.type === 'all' ? undefined : filters.type;
  const { data: categories = [] } = useCategories(categoryType);

  if (isError && !isLoading) {
    return (
      <Screen>
        <ErrorState
          title="Couldn't load transactions"
          message={getErrorMessage(error, 'Please try again.')}
          onRetry={() => {
            void refetch();
          }}
        />
      </Screen>
    );
  }

  return (
    <View style={styles.root}>
      <Screen
        scrollable
        refreshing={isRefetching}
        onRefresh={() => {
          void refetch();
        }}
        contentStyle={styles.content}
      >
        <Text variant="headlineSmall" style={styles.title}>
          Transactions
        </Text>
        <SyncStatusBanner />
        <Button
          mode="text"
          onPress={() => router.push('/recurring' as Href)}
          style={styles.recurringLink}
        >
          Recurring transactions
        </Button>

        <AppTextInput
          label="Search"
          value={filters.search}
          onChangeText={setSearch}
          leftIcon={uiIcons.search}
          placeholder="Title, category, or description"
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
              selected={filters.type === item.key}
              onPress={() => setType(item.key)}
              showSelectedOverlay
              compact
            >
              {item.label}
            </Chip>
          ))}
        </View>

        <Text variant="labelLarge" style={styles.sectionLabel}>
          Category
        </Text>
        <View style={styles.chips}>
          <Chip
            selected={filters.categoryId === 'all'}
            onPress={() => setCategoryId('all')}
            showSelectedOverlay
            compact
          >
            All categories
          </Chip>
          {categories.map((category) => (
            <Chip
              key={category.id}
              selected={filters.categoryId === category.id}
              onPress={() => setCategoryId(category.id)}
              showSelectedOverlay
              compact
            >
              {category.name}
            </Chip>
          ))}
        </View>

        <Text variant="labelLarge" style={styles.sectionLabel}>
          Date range
        </Text>
        <View style={styles.dateRow}>
          <DatePickerField
            label="From"
            value={filters.dateFrom}
            onChange={setDateFrom}
            clearable
            maximumDate={filters.dateTo ? parseDateOnlyString(filters.dateTo) : undefined}
            style={styles.dateInput}
          />
          <DatePickerField
            label="To"
            value={filters.dateTo}
            onChange={setDateTo}
            clearable
            minimumDate={filters.dateFrom ? parseDateOnlyString(filters.dateFrom) : undefined}
            style={styles.dateInput}
          />
        </View>

        <View style={styles.chips}>
          <Chip
            selected={filters.sort === 'newest'}
            onPress={() => setSort('newest')}
            showSelectedOverlay
            compact
          >
            Newest
          </Chip>
          <Chip
            selected={filters.sort === 'oldest'}
            onPress={() => setSort('oldest')}
            showSelectedOverlay
            compact
          >
            Oldest
          </Chip>
          <Chip compact onPress={resetFilters}>
            Reset
          </Chip>
        </View>

        <SectionHeader
          title={`${transactions.length} result${transactions.length === 1 ? '' : 's'}`}
        />

        {isLoading ? (
          <View style={styles.list}>
            <SkeletonCard />
            <SkeletonCard />
            <SkeletonCard />
          </View>
        ) : transactions.length === 0 ? (
          <EmptyState
            title="No transactions found"
            description="Try another search or add your first transaction."
            icon="magnify-close"
            actionLabel="Add transaction"
            onActionPress={() => router.push('/transaction/new')}
          />
        ) : (
          <View style={styles.list}>
            {transactions.map((tx) => (
              <TransactionCard
                key={tx.id}
                title={tx.title}
                category={tx.category_name}
                amount={tx.amount}
                type={tx.type}
                dateLabel={formatRelativeDate(`${tx.transaction_date}T12:00:00`)}
                currency={currency}
                icon={tx.category_icon}
                onPress={() => router.push(`/transaction/${tx.id}` as Href)}
              />
            ))}
          </View>
        )}
      </Screen>

      <FAB
        icon={uiIcons.add}
        label="Add"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        color={theme.colors.onPrimary}
        onPress={() => router.push('/transaction/new')}
        accessibilityLabel="Add transaction"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  content: {
    paddingBottom: spacing.massive * 2,
  },
  title: {
    marginBottom: spacing.sm,
  },
  recurringLink: {
    alignSelf: 'flex-start',
    marginBottom: spacing.md,
  },
  sectionLabel: {
    marginBottom: spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginBottom: spacing.lg,
  },
  dateRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  dateInput: {
    flex: 1,
  },
  list: {
    gap: spacing.sm,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.xl,
    borderRadius: radii.full,
  },
});
