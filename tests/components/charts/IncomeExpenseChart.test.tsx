import { type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { render, type RenderResult } from '@testing-library/react-native';

import { IncomeExpenseChart } from '@/components/charts/IncomeExpenseChart';
import type { IncomeExpensePoint } from '@/features/dashboard/types';
import { financeColors, radii, spacing } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { formatCurrency } from '@/utils/currency';

interface CardProps {
  style?: unknown;
  mode?: string;
}

interface TextProps {
  children?: ReactNode;
  variant?: string;
  style?: unknown;
  numberOfLines?: number;
}

const mockCards: CardProps[] = [];
const mockTexts: TextProps[] = [];
const theme = {
  dark: false,
  colors: {
    elevation: { level1: '#F1F5F9' },
    onSurfaceVariant: '#64748B',
  },
};

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, View } = require('react-native');

  function Card({ children, ...props }: CardProps & { children?: ReactNode }) {
    mockCards.push(props);
    return React.createElement(View, { testID: 'income-expense-chart' }, children);
  }
  function CardContent({ children }: { children?: ReactNode }) {
    return React.createElement(View, null, children);
  }
  Card.Content = CardContent;

  return {
    ...jest.requireActual('react-native-paper'),
    useTheme: () => theme,
    Card,
    Text: ({ children, variant, style, numberOfLines }: TextProps) => {
      mockTexts.push({ children, variant, style, numberOfLines });
      return React.createElement(Text, { style, numberOfLines }, children);
    },
  };
});

const january: IncomeExpensePoint = { label: 'Jan', income: 100, expense: 40 };
const february: IncomeExpensePoint = { label: 'Feb', income: 80, expense: 90 };

function totals(points: IncomeExpensePoint[]) {
  return {
    income: points.reduce((sum, point) => sum + point.income, 0),
    expense: points.reduce((sum, point) => sum + point.expense, 0),
  };
}

function summary(points: IncomeExpensePoint[], currency: SupportedCurrency = 'MYR'): string {
  const { income, expense } = totals(points);
  return `${formatCurrency(income, currency)} in · ${formatCurrency(expense, currency)} out`;
}

function barHeight(value: number, points: IncomeExpensePoint[]): number {
  const maxValue = Math.max(1, ...points.flatMap((point) => [point.income, point.expense]));
  return Math.max(4, (value / maxValue) * 96);
}

function incomeLabel(point: IncomeExpensePoint, currency: SupportedCurrency = 'MYR'): string {
  return `${point.label} income ${formatCurrency(point.income, currency)}`;
}

function expenseLabel(point: IncomeExpensePoint, currency: SupportedCurrency = 'MYR'): string {
  return `${point.label} expenses ${formatCurrency(point.expense, currency)}`;
}

function lastCard(): CardProps {
  const card = mockCards.at(-1);
  if (!card) {
    throw new Error('IncomeExpenseChart did not render a card');
  }
  return card;
}

function textContent(children: ReactNode): string {
  if (Array.isArray(children)) {
    return children.map((child) => textContent(child)).join('');
  }
  if (children == null || typeof children === 'boolean') {
    return '';
  }
  return String(children);
}

function textByValueAndVariant(value: string, variant: string): TextProps {
  const text = mockTexts.find(
    (entry) => textContent(entry.children) === value && entry.variant === variant,
  );
  if (!text) {
    throw new Error(`Text "${value}" with variant "${variant}" was not rendered`);
  }
  return text;
}

function chartArea(view: RenderResult) {
  const area = view.getByTestId('income-expense-chart').queryAll((node) => {
    return StyleSheet.flatten(node.props.style)?.height === 132;
  })[0];
  if (!area) {
    throw new Error('IncomeExpenseChart did not render the chart area');
  }
  return area;
}

function dots(view: RenderResult) {
  return view.getByTestId('income-expense-chart').queryAll((node) => {
    const style = StyleSheet.flatten(node.props.style);
    return style?.width === 8 && style?.height === 8;
  });
}

function barStyle(
  value: number,
  points: IncomeExpensePoint[],
  color: string,
): Record<string, unknown> {
  return {
    width: 10,
    borderRadius: radii.sm,
    minHeight: 4,
    height: barHeight(value, points),
    backgroundColor: color,
  };
}

describe('IncomeExpenseChart', () => {
  beforeEach(() => {
    mockCards.length = 0;
    mockTexts.length = 0;
    theme.dark = false;
  });

  it('shows zero totals and no columns when there are no periods', async () => {
    const view = await render(<IncomeExpenseChart points={[]} />);

    expect(view.getByText('Income vs expenses')).toBeTruthy();
    expect(view.getByText(summary([]))).toBeTruthy();
    expect(view.getByText('Income')).toBeTruthy();
    expect(view.getByText('Expenses')).toBeTruthy();
    expect(chartArea(view).children).toHaveLength(0);
    expect(mockCards).toHaveLength(1);
  });

  it('shows the title, totals, period labels, and scaled bars', async () => {
    const points = [january, february];
    const view = await render(<IncomeExpenseChart points={points} />);
    const januaryIncome = view.getByLabelText(incomeLabel(january));
    const januaryExpense = view.getByLabelText(expenseLabel(january));
    const [incomeDot, expenseDot] = dots(view);
    const periodLabel = view.getByText(january.label);

    expect(view.getByText('Income vs expenses')).toBeTruthy();
    expect(view.getByText(summary(points))).toBeTruthy();
    expect(view.getByText(february.label)).toBeTruthy();
    expect(view.getByLabelText(incomeLabel(february))).toBeTruthy();
    expect(view.getByLabelText(expenseLabel(february))).toBeTruthy();
    expect(textByValueAndVariant('Income vs expenses', 'titleMedium')).toBeTruthy();
    expect(
      StyleSheet.flatten(textByValueAndVariant(summary(points), 'bodySmall').style as never),
    ).toEqual({ color: theme.colors.onSurfaceVariant, marginTop: spacing.xs });
    expect(textByValueAndVariant(january.label, 'labelSmall')).toBeTruthy();
    expect(
      StyleSheet.flatten(textByValueAndVariant(january.label, 'labelSmall').style as never),
    ).toEqual({ color: theme.colors.onSurfaceVariant });
    expect(textByValueAndVariant('Income', 'labelMedium')).toBeTruthy();
    expect(textByValueAndVariant('Expenses', 'labelMedium')).toBeTruthy();
    expect(chartArea(view).children).toHaveLength(2);
    expect(StyleSheet.flatten(chartArea(view).props.style)).toEqual({
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: spacing.sm,
      height: 132,
      marginTop: spacing.lg,
    });
    expect(StyleSheet.flatten(januaryIncome.props.style)).toEqual(
      barStyle(january.income, points, financeColors.light.income),
    );
    expect(StyleSheet.flatten(januaryExpense.props.style)).toEqual(
      barStyle(january.expense, points, financeColors.light.expense),
    );
    expect(januaryIncome.parent).toBe(januaryExpense.parent);
    expect(StyleSheet.flatten(januaryIncome.parent?.props.style)).toEqual({
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: 4,
      height: 100,
    });
    expect(StyleSheet.flatten(periodLabel.parent?.props.style)).toEqual({
      flex: 1,
      alignItems: 'center',
      gap: spacing.xs,
    });
    expect(StyleSheet.flatten(view.getByText('Income').parent?.props.style)).toEqual({
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    });
    expect(StyleSheet.flatten(view.getByText('Income').parent?.parent?.props.style)).toEqual({
      flexDirection: 'row',
      gap: spacing.lg,
      marginTop: spacing.lg,
    });
    expect(StyleSheet.flatten(incomeDot?.props.style)).toEqual({
      width: 8,
      height: 8,
      borderRadius: radii.full,
      backgroundColor: financeColors.light.income,
    });
    expect(StyleSheet.flatten(expenseDot?.props.style)).toEqual({
      width: 8,
      height: 8,
      borderRadius: radii.full,
      backgroundColor: financeColors.light.expense,
    });
  });

  it('uses an explicit currency in the totals and bar labels', async () => {
    const view = await render(<IncomeExpenseChart points={[january]} currency="MYR" />);

    expect(view.getByText(summary([january], 'MYR'))).toBeTruthy();
    expect(view.getByLabelText(incomeLabel(january, 'MYR'))).toBeTruthy();
    expect(view.getByLabelText(expenseLabel(january, 'MYR'))).toBeTruthy();
  });

  it('uses a custom title', async () => {
    const view = await render(<IncomeExpenseChart points={[january]} title="Cash flow" />);

    expect(view.getByText('Cash flow')).toBeTruthy();
    expect(textByValueAndVariant('Cash flow', 'titleMedium')).toBeTruthy();
    expect(view.queryByText('Income vs expenses')).toBeNull();
  });

  it('renders an elevated card on the raised surface', async () => {
    await render(<IncomeExpenseChart points={[january]} />);

    expect(lastCard().mode).toBe('elevated');
    expect(StyleSheet.flatten(lastCard().style as never)).toEqual({
      borderRadius: radii.lg,
      backgroundColor: theme.colors.elevation.level1,
    });
  });

  it('keeps a visible bar when an amount is zero', async () => {
    const point = { label: 'Mar', income: 50, expense: 0 };
    const view = await render(<IncomeExpenseChart points={[point]} />);
    const income = view.getByLabelText(incomeLabel(point));
    const expense = view.getByLabelText(expenseLabel(point));

    expect(view.getByText(point.label)).toBeTruthy();
    expect(StyleSheet.flatten(income.props.style).height).toBe(96);
    expect(StyleSheet.flatten(expense.props.style).height).toBe(4);
  });

  it('floors the chart scale at 1 when every amount is below 1', async () => {
    const point = { label: 'Week', income: 0.5, expense: 0.25 };
    const view = await render(<IncomeExpenseChart points={[point]} />);

    expect(StyleSheet.flatten(view.getByLabelText(incomeLabel(point)).props.style).height).toBe(48);
    expect(StyleSheet.flatten(view.getByLabelText(expenseLabel(point)).props.style).height).toBe(
      24,
    );
  });

  it('uses the dark income and expense colors in dark mode', async () => {
    theme.dark = true;
    const view = await render(<IncomeExpenseChart points={[january]} />);
    const [incomeDot, expenseDot] = dots(view);

    expect(StyleSheet.flatten(view.getByLabelText(incomeLabel(january)).props.style)).toEqual(
      barStyle(january.income, [january], financeColors.dark.income),
    );
    expect(StyleSheet.flatten(view.getByLabelText(expenseLabel(january)).props.style)).toEqual(
      barStyle(january.expense, [january], financeColors.dark.expense),
    );
    expect(StyleSheet.flatten(incomeDot?.props.style).backgroundColor).toBe(
      financeColors.dark.income,
    );
    expect(StyleSheet.flatten(expenseDot?.props.style).backgroundColor).toBe(
      financeColors.dark.expense,
    );
  });
});
