import type { ReactElement } from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { IncomeExpenseChart } from '@/components/charts/IncomeExpenseChart';
import { BalanceCard } from '@/components/cards/BalanceCard';
import { BudgetProgressCard } from '@/components/cards/BudgetProgressCard';
import { SummaryMetricCard } from '@/components/cards/SummaryMetricCard';
import { TransactionCard } from '@/components/cards/TransactionCard';

function renderCard(ui: ReactElement) {
  return render(<PaperProvider>{ui}</PaperProvider>);
}

describe('dashboard and transaction cards', () => {
  it('shows the balance and monthly income and expense totals', async () => {
    const view = await renderCard(
      <>
        <BalanceCard balance={1500} trendPercent={12.5} />
        <SummaryMetricCard label="Income" amount={2000} signed />
        <SummaryMetricCard label="Expenses" amount={500} />
      </>,
    );

    expect(view.getByText('Current balance')).toBeTruthy();
    expect(view.getByText('Income')).toBeTruthy();
    expect(view.getByText('Expenses')).toBeTruthy();
    expect(view.getByText('+12.5%')).toBeTruthy();
    expect(view.getByLabelText(/Income/)).toBeTruthy();
  });

  it('opens a transaction when its card is pressed', async () => {
    const onPress = jest.fn();
    const view = await renderCard(
      <TransactionCard
        title="Coffee"
        category="Food"
        amount={12}
        type="expense"
        dateLabel="Today"
        onPress={onPress}
      />,
    );

    fireEvent.press(view.getByRole('button', { name: /Coffee/ }));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(view.getByText('Food · Today')).toBeTruthy();
  });

  it('shows remaining budget and the over-budget state', async () => {
    const normal = await renderCard(
      <BudgetProgressCard
        name="Groceries"
        spent={40}
        limit={100}
        remaining={60}
        utilizationPercent={40}
        status="normal"
      />,
    );
    expect(normal.getByText('Normal')).toBeTruthy();
    expect(normal.getByText(/remaining/)).toBeTruthy();

    const over = await renderCard(
      <BudgetProgressCard
        name="Transport"
        spent={120}
        limit={100}
        remaining={-20}
        utilizationPercent={120}
        status="over"
      />,
    );
    expect(over.getByText('Over budget')).toBeTruthy();
    expect(over.getByText(/Over by/)).toBeTruthy();
  });

  it('summarizes income and expenses on the home chart', async () => {
    const view = await renderCard(
      <IncomeExpenseChart
        points={[
          { label: 'Nov', income: 1000, expense: 400 },
          { label: 'Dec', income: 500, expense: 200 },
        ]}
      />,
    );

    expect(view.getByText('Income vs expenses')).toBeTruthy();
    expect(view.getByText(/in ·/)).toBeTruthy();
    expect(view.getByText('Nov')).toBeTruthy();
    expect(view.getByText('Dec')).toBeTruthy();
  });
});
