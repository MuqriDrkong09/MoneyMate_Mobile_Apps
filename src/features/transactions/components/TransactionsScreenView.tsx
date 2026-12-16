import { type Href, router } from 'expo-router';
import { memo, useCallback } from 'react';
import { FlatList, RefreshControl, StyleSheet, View } from 'react-native';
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
import type { MoneyTransaction } from '@/features/transactions/types';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { radii, spacing, uiIcons } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatRelativeDate, parseDateOnlyString } from '@/utils/date';
import { getErrorMessage } from '@/utils/errors';

interface TransactionsScreenViewProps {
  currency: SupportedCurrency;
}

const TransactionListRow = memo(function TransactionListRow({
  transaction,
  currency,
}: {
  transaction: MoneyTransaction;
  currency: SupportedCurrency;
}) {
  const onPress = useCallback(() => {
    router.push(`/transaction/${transaction.id}` as Href);
  }, [transaction.id]);

  return (
    <TransactionCard
      title={transaction.title}
      category={transaction.category_name}
      amount={transaction.amount}
      type={transaction.type}
      dateLabel={formatRelativeDate(`${transaction.transaction_date}T12:00:00`)}
      currency={currency}
      icon={transaction.category_icon}
      onPress={onPress}
    />
  );
});

function TransactionListHeader({ resultCount }: { resultCount: number }) {
  const filters = useTransactionFiltersStore();
  const setSearch = useTransactionFiltersStore((state) => state.setSearch);
  const setType = useTransactionFiltersStore((state) => state.setType);
  const setCategoryId = useTransactionFiltersStore((state) => state.setCategoryId);
  const setDateFrom = useTransactionFiltersStore((state) => state.setDateFrom);
  const setDateTo = useTransactionFiltersStore((state) => state.setDateTo);
  const setSort = useTransactionFiltersStore((state) => state.setSort);
  const resetFilters = useTransactionFiltersStore((state) => state.resetFilters);
  const categoryType = filters.type === 'all' ? undefined : filters.type;
  const { data: categories = [] } = useCategories(categoryType);

  return (
    <View>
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

      <SectionHeader title={`${resultCount} result${resultCount === 1 ? '' : 's'}`} />
    </View>
  );
}

function keyExtractor(item: MoneyTransaction) {
  return item.id;
}

export function TransactionsScreenView({ currency }: TransactionsScreenViewProps) {
  const theme = useTheme();
  const { horizontalGutter, contentMaxWidth, isCompact } = useResponsiveLayout();
  const { transactions, isLoading, isError, error, isRefetching, refetch } = useTransactionsList();

  const renderItem = useCallback(
    ({ item }: { item: MoneyTransaction }) => (
      <TransactionListRow transaction={item} currency={currency} />
    ),
    [currency],
  );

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

  const rows = isLoading ? [] : transactions;

  return (
    <View style={[styles.root, { backgroundColor: theme.colors.background }]}>
      <FlatList
        data={rows}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={<TransactionListHeader resultCount={transactions.length} />}
        ListEmptyComponent={
          isLoading ? (
            <View style={styles.list}>
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </View>
          ) : (
            <EmptyState
              title="No transactions found"
              description="Try another search or add your first transaction."
              icon="magnify-close"
              actionLabel="Add transaction"
              onActionPress={() => router.push('/transaction/new')}
            />
          )
        }
        ItemSeparatorComponent={RowSeparator}
        contentContainerStyle={[
          styles.content,
          {
            paddingHorizontal: horizontalGutter,
            paddingTop: isCompact ? spacing.xl : spacing.xxl,
            maxWidth: contentMaxWidth,
          },
        ]}
        style={styles.listView}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={8}
        windowSize={8}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => {
              void refetch();
            }}
            tintColor={theme.colors.primary}
            colors={[theme.colors.primary]}
          />
        }
      />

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

function RowSeparator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  listView: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    alignSelf: 'center',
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
  separator: {
    height: spacing.sm,
  },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.xl,
    borderRadius: radii.full,
  },
});
