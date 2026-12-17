import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { BudgetUtilizationChart } from '@/components/charts/BudgetUtilizationChart';
import type { BudgetUtilizationItem } from '@/features/analytics/types';
import {
  BUDGET_STATUS_LABELS,
  type BudgetStatus,
} from '@/features/budgets/config/budgetThresholds';
import {
  formatUtilizationPercent,
  getBudgetProgressFill,
} from '@/features/budgets/utils/budgetProgress';
import { financeColors, radii } from '@/theme';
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

interface BarProps {
  progress?: number;
  color?: string;
  style?: unknown;
}

const mockCards: CardProps[] = [];
const mockTexts: TextProps[] = [];
const mockBars: BarProps[] = [];
const theme = {
  dark: false,
  colors: {
    elevation: { level1: '#F1F5F9' },
    onSurfaceVariant: '#64748B',
    error: '#B91C1C',
    tertiary: '#C2410C',
    secondary: '#1E3A5F',
  },
};

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, View } = require('react-native');

  function Card({ children, ...props }: CardProps & { children?: ReactNode }) {
    mockCards.push(props);
    return React.createElement(View, { testID: 'budget-utilization' }, children);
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
    ProgressBar: ({ progress, color, style }: BarProps) => {
      mockBars.push({ progress, color, style });
      return React.createElement(View, { testID: 'progress' });
    },
  };
});

const base: BudgetUtilizationItem = {
  id: 'food',
  name: 'Food',
  spent: 200,
  limit: 500,
  utilizationPercent: 40,
  status: 'normal',
};

function item(
  overrides: Partial<BudgetUtilizationItem> & Pick<BudgetUtilizationItem, 'id' | 'name'>,
): BudgetUtilizationItem {
  return { ...base, ...overrides };
}

function lastCard(): CardProps {
  const card = mockCards.at(-1);
  if (!card) {
    throw new Error('BudgetUtilizationChart did not render a card');
  }
  return card;
}

function lastBar(): BarProps {
  const bar = mockBars.at(-1);
  if (!bar) {
    throw new Error('BudgetUtilizationChart did not render a progress bar');
  }
  return bar;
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

function textByValue(value: string): TextProps {
  const text = mockTexts.find((entry) => textContent(entry.children) === value);
  if (!text) {
    throw new Error(`Text "${value}" was not rendered`);
  }
  return text;
}

function summary(budget: BudgetUtilizationItem, currency: SupportedCurrency = 'MYR'): string {
  return `${formatCurrency(budget.spent, currency)} / ${formatCurrency(budget.limit, currency)} · ${BUDGET_STATUS_LABELS[budget.status]}`;
}

describe('BudgetUtilizationChart', () => {
  beforeEach(() => {
    mockCards.length = 0;
    mockTexts.length = 0;
    mockBars.length = 0;
    theme.dark = false;
  });

  it('renders nothing when there are no budgets', async () => {
    const view = await render(<BudgetUtilizationChart items={[]} />);

    expect(view.toJSON()).toBeNull();
    expect(view.queryByText('Budget utilization')).toBeNull();
    expect(mockCards).toHaveLength(0);
    expect(mockBars).toHaveLength(0);
  });

  it('shows the title, budget name, utilization, and spent amount', async () => {
    const view = await render(<BudgetUtilizationChart items={[base]} />);
    const percent = formatUtilizationPercent(base.utilizationPercent);
    const spentLabel = summary(base);

    expect(view.getByText('Budget utilization')).toBeTruthy();
    expect(view.getByText('Food')).toBeTruthy();
    expect(view.getByText(percent)).toBeTruthy();
    expect(view.getByText(spentLabel)).toBeTruthy();
    expect(textByValue('Budget utilization')).toMatchObject({ variant: 'titleMedium' });
    expect(textByValue('Food')).toMatchObject({ variant: 'titleSmall', numberOfLines: 1 });
    expect(StyleSheet.flatten(textByValue('Food').style as never)).toEqual({ flex: 1 });
    expect(textByValue(percent)).toMatchObject({ variant: 'labelMedium' });
    expect(textByValue(spentLabel)).toMatchObject({ variant: 'bodySmall' });
    expect(StyleSheet.flatten(textByValue(spentLabel).style as never)).toEqual({
      color: theme.colors.onSurfaceVariant,
    });
  });

  it('uses an explicit currency', async () => {
    const view = await render(<BudgetUtilizationChart items={[base]} currency="MYR" />);

    expect(view.getByText(summary(base, 'MYR'))).toBeTruthy();
  });

  it('renders an elevated card on the raised surface', async () => {
    await render(<BudgetUtilizationChart items={[base]} />);

    expect(lastCard().mode).toBe('elevated');
    expect(StyleSheet.flatten(lastCard().style as never)).toEqual({
      borderRadius: radii.lg,
      backgroundColor: theme.colors.elevation.level1,
    });
  });

  it('shows at most six budgets, in the given order', async () => {
    const budgets = Array.from({ length: 7 }, (_, index) =>
      item({
        id: `budget-${index + 1}`,
        name: `Budget ${index + 1}`,
        utilizationPercent: index * 10,
      }),
    );
    const view = await render(<BudgetUtilizationChart items={budgets} />);

    expect(mockBars).toHaveLength(6);
    budgets.slice(0, 6).forEach((budget, index) => {
      expect(view.getByText(budget.name)).toBeTruthy();
      expect(mockBars[index]?.progress).toBe(getBudgetProgressFill(budget.utilizationPercent));
    });
    expect(view.queryByText('Budget 7')).toBeNull();
  });

  describe('progress', () => {
    it('fills the bar from the utilization and colors a normal budget with the secondary color', async () => {
      await render(<BudgetUtilizationChart items={[base]} />);
      const percent = formatUtilizationPercent(base.utilizationPercent);

      expect(lastBar()).toMatchObject({
        progress: getBudgetProgressFill(base.utilizationPercent),
        color: theme.colors.secondary,
      });
      expect(StyleSheet.flatten(lastBar().style as never)).toEqual({
        height: 8,
        borderRadius: radii.full,
      });
      expect(StyleSheet.flatten(textByValue(percent).style as never)).toEqual({
        color: theme.colors.secondary,
      });
    });

    it('caps the bar at full when spending is past the limit', async () => {
      await render(
        <BudgetUtilizationChart items={[{ ...base, utilizationPercent: 150, status: 'over' }]} />,
      );

      expect(lastBar().progress).toBe(1);
    });
  });

  describe('status colors', () => {
    it.each<[BudgetStatus, string]>([
      ['approaching', theme.colors.tertiary],
      ['critical', theme.colors.error],
      ['normal', theme.colors.secondary],
    ])('colors a %s budget with the matching theme color', async (status, color) => {
      const budget = { ...base, status };
      const view = await render(<BudgetUtilizationChart items={[budget]} />);
      const percent = formatUtilizationPercent(budget.utilizationPercent);

      expect(lastBar().color).toBe(color);
      expect(StyleSheet.flatten(textByValue(percent).style as never)).toEqual({ color });
      expect(view.getByText(summary(budget))).toBeTruthy();
    });

    it('uses the expense color when the budget is over', async () => {
      const over = { ...base, status: 'over' as const, utilizationPercent: 116 };
      const view = await render(<BudgetUtilizationChart items={[over]} />);
      const percent = formatUtilizationPercent(over.utilizationPercent);

      expect(lastBar().color).toBe(financeColors.light.expense);
      expect(StyleSheet.flatten(textByValue(percent).style as never)).toEqual({
        color: financeColors.light.expense,
      });
      expect(view.getByText(summary(over))).toBeTruthy();
    });

    it('uses the dark expense color in dark mode', async () => {
      theme.dark = true;
      await render(
        <BudgetUtilizationChart items={[{ ...base, status: 'over', utilizationPercent: 116 }]} />,
      );

      expect(lastBar().color).toBe(financeColors.dark.expense);
    });
  });
});
