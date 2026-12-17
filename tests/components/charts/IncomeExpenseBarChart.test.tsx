import { type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { render, type RenderResult } from '@testing-library/react-native';

import { IncomeExpenseBarChart } from '@/components/charts/IncomeExpenseBarChart';
import type { ComparisonPoint } from '@/features/analytics/types';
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

interface BarDatum {
  value: number;
  label?: string;
  spacing?: number;
  labelWidth?: number;
  labelTextStyle?: { color: string; fontSize: number };
  frontColor: string;
}

interface BarProps {
  data: BarDatum[];
  barWidth?: number;
  spacing?: number;
  roundedTop?: boolean;
  roundedBottom?: boolean;
  hideRules?: boolean;
  rulesColor?: string;
  xAxisColor?: string;
  yAxisColor?: string;
  yAxisTextStyle?: { fontSize?: number; color?: string };
  noOfSections?: number;
  maxValue?: number;
  height?: number;
  isAnimated?: boolean;
  animationDuration?: number;
}

const mockCards: CardProps[] = [];
const mockTexts: TextProps[] = [];
const mockBarProps: { current: BarProps | null } = { current: null };
const theme = {
  dark: false,
  colors: {
    elevation: { level1: '#F1F5F9' },
    onSurfaceVariant: '#64748B',
    outlineVariant: '#CBD5E1',
  },
};

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, View } = require('react-native');

  function Card({ children, ...props }: CardProps & { children?: ReactNode }) {
    mockCards.push(props);
    return React.createElement(View, { testID: 'income-expense-card' }, children);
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

jest.mock('react-native-gifted-charts', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  return {
    BarChart: (props: BarProps) => {
      mockBarProps.current = props;
      return React.createElement(View, { testID: 'bar-chart' });
    },
  };
});

const january: ComparisonPoint = { label: 'Jan', income: 100, expense: 40 };
const february: ComparisonPoint = { label: 'Feb', income: 80, expense: 90 };

function totals(points: ComparisonPoint[]) {
  return {
    income: points.reduce((sum, point) => sum + point.income, 0),
    expense: points.reduce((sum, point) => sum + point.expense, 0),
  };
}

function summary(points: ComparisonPoint[], currency: SupportedCurrency = 'MYR'): string {
  const { income, expense } = totals(points);
  return `${formatCurrency(income, currency)} in · ${formatCurrency(expense, currency)} out`;
}

function expectedMax(points: ComparisonPoint[]): number {
  return Math.max(1, ...points.flatMap((point) => [point.income, point.expense])) * 1.15;
}

function expectedBars(
  points: ComparisonPoint[],
  finance: { income: string; expense: string },
): BarDatum[] {
  return points.flatMap((point) => [
    {
      value: point.income,
      label: point.label,
      spacing: 6,
      labelWidth: 36,
      labelTextStyle: { color: theme.colors.onSurfaceVariant, fontSize: 10 },
      frontColor: finance.income,
    },
    {
      value: point.expense,
      frontColor: finance.expense,
    },
  ]);
}

function chart(): BarProps {
  if (!mockBarProps.current) {
    throw new Error('IncomeExpenseBarChart did not render a bar chart');
  }
  return mockBarProps.current;
}

function lastCard(): CardProps {
  const card = mockCards.at(-1);
  if (!card) {
    throw new Error('IncomeExpenseBarChart did not render a card');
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

function dots(view: RenderResult) {
  return view.getByTestId('income-expense-card').queryAll((node) => {
    const style = StyleSheet.flatten(node.props.style);
    return style?.width === 8 && style?.height === 8;
  });
}

describe('IncomeExpenseBarChart', () => {
  beforeEach(() => {
    mockCards.length = 0;
    mockTexts.length = 0;
    mockBarProps.current = null;
    theme.dark = false;
  });

  it.each([
    ['there are no periods', []],
    [
      'every amount is zero',
      [
        { label: 'Jan', income: 0, expense: 0 },
        { label: 'Feb', income: 0, expense: 0 },
      ],
    ],
  ])('renders nothing when %s', async (_name, points) => {
    const view = await render(<IncomeExpenseBarChart points={points} />);

    expect(view.toJSON()).toBeNull();
    expect(view.queryByText('Income vs expenses')).toBeNull();
    expect(mockCards).toHaveLength(0);
    expect(mockBarProps.current).toBeNull();
  });

  it('shows the title, totals, legend, and one income and expense bar per period', async () => {
    const points = [january, february];
    const view = await render(<IncomeExpenseBarChart points={points} />);
    const incomeDot = dots(view)[0];
    const expenseDot = dots(view)[1];
    const incomeLabel = view.getByText('Income');

    expect(view.getByText('Income vs expenses')).toBeTruthy();
    expect(view.getByText(summary(points))).toBeTruthy();
    expect(textByValueAndVariant('Income vs expenses', 'titleMedium')).toBeTruthy();
    expect(
      StyleSheet.flatten(textByValueAndVariant(summary(points), 'bodySmall').style as never),
    ).toEqual({ color: theme.colors.onSurfaceVariant, marginTop: spacing.xs });
    expect(textByValueAndVariant('Income', 'labelMedium')).toBeTruthy();
    expect(textByValueAndVariant('Expenses', 'labelMedium')).toBeTruthy();
    expect(
      StyleSheet.flatten(textByValueAndVariant('Income', 'labelMedium').style as never),
    ).toEqual({
      color: theme.colors.onSurfaceVariant,
    });
    expect(chart().data).toEqual(expectedBars(points, financeColors.light));
    expect(chart().maxValue).toBe(expectedMax(points));
    expect(StyleSheet.flatten(view.getByTestId('bar-chart').parent?.props.style)).toEqual({
      marginTop: spacing.lg,
      overflow: 'hidden',
    });
    expect(StyleSheet.flatten(incomeLabel.parent?.props.style)).toEqual({
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    });
    expect(StyleSheet.flatten(incomeLabel.parent?.parent?.props.style)).toEqual({
      flexDirection: 'row',
      gap: spacing.lg,
      marginTop: spacing.md,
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

  it('uses an explicit currency', async () => {
    const view = await render(<IncomeExpenseBarChart points={[january]} currency="MYR" />);

    expect(view.getByText(summary([january], 'MYR'))).toBeTruthy();
  });

  it('uses a custom title', async () => {
    const view = await render(<IncomeExpenseBarChart points={[january]} title="Cash flow" />);

    expect(view.getByText('Cash flow')).toBeTruthy();
    expect(textByValueAndVariant('Cash flow', 'titleMedium')).toBeTruthy();
    expect(view.queryByText('Income vs expenses')).toBeNull();
  });

  it('renders an elevated card on the raised surface', async () => {
    await render(<IncomeExpenseBarChart points={[january]} />);

    expect(lastCard().mode).toBe('elevated');
    expect(StyleSheet.flatten(lastCard().style as never)).toEqual({
      borderRadius: radii.lg,
      backgroundColor: theme.colors.elevation.level1,
    });
  });

  it('configures the grouped bar chart', async () => {
    const points = [january, february];
    await render(<IncomeExpenseBarChart points={points} />);

    expect(chart()).toMatchObject({
      barWidth: 14,
      spacing: 16,
      roundedTop: true,
      roundedBottom: true,
      hideRules: false,
      rulesColor: theme.colors.outlineVariant,
      xAxisColor: theme.colors.outlineVariant,
      yAxisColor: theme.colors.outlineVariant,
      yAxisTextStyle: { fontSize: 10, color: theme.colors.onSurfaceVariant },
      noOfSections: 4,
      maxValue: expectedMax(points),
      height: 180,
      isAnimated: true,
      animationDuration: 500,
    });
  });

  it('keeps a zero period when another period has activity', async () => {
    const points = [
      { label: 'Jan', income: 0, expense: 0 },
      { label: 'Feb', income: 10, expense: 5 },
    ];
    const view = await render(<IncomeExpenseBarChart points={points} />);

    expect(view.getByText(summary(points))).toBeTruthy();
    expect(chart().data).toEqual(expectedBars(points, financeColors.light));
  });

  it('floors the chart scale at 1 when every amount is below 1', async () => {
    const points = [{ label: 'Week', income: 0.4, expense: 0.2 }];
    await render(<IncomeExpenseBarChart points={points} />);

    expect(chart().maxValue).toBe(1.15);
    expect(chart().data.map((bar) => bar.value)).toEqual([0.4, 0.2]);
  });

  it.each([
    ['income', { label: 'Jan', income: 25, expense: 0 }],
    ['expenses', { label: 'Jan', income: 0, expense: 25 }],
  ])('renders when only %s is recorded', async (_side, point) => {
    const view = await render(<IncomeExpenseBarChart points={[point]} />);

    expect(view.getByText(summary([point]))).toBeTruthy();
    expect(chart().data).toEqual(expectedBars([point], financeColors.light));
  });

  it('uses the dark income and expense colors in dark mode', async () => {
    theme.dark = true;
    const view = await render(<IncomeExpenseBarChart points={[january]} />);
    const [incomeDot, expenseDot] = dots(view);

    expect(chart().data).toEqual(expectedBars([january], financeColors.dark));
    expect(StyleSheet.flatten(incomeDot?.props.style).backgroundColor).toBe(
      financeColors.dark.income,
    );
    expect(StyleSheet.flatten(expenseDot?.props.style).backgroundColor).toBe(
      financeColors.dark.expense,
    );
  });
});
