import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { BudgetProgressCard } from '@/components/cards/BudgetProgressCard';
import { BUDGET_STATUS_LABELS } from '@/features/budgets/config/budgetThresholds';
import type { BudgetStatus } from '@/features/budgets/config/budgetThresholds';
import {
  formatUtilizationPercent,
  getBudgetProgressFill,
} from '@/features/budgets/utils/budgetProgress';
import { financeColors, radii, spacing } from '@/theme';
import { formatCurrency } from '@/utils/currency';

interface CardProps {
  style?: unknown;
  mode?: string;
  onPress?: () => void;
  accessibilityRole?: string;
  accessibilityLabel?: string;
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

interface CardInput {
  name: string;
  spent: number;
  limit: number;
  remaining: number;
  utilizationPercent: number;
  status: BudgetStatus;
  currency?: 'MYR';
  onPress?: () => void;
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
  const { Pressable, Text, View } = require('react-native');

  function Card({
    children,
    onPress,
    accessibilityRole,
    accessibilityLabel,
    ...props
  }: CardProps & { children?: ReactNode }) {
    mockCards.push({ onPress, accessibilityRole, accessibilityLabel, ...props });
    return React.createElement(
      Pressable,
      { onPress, accessibilityRole, accessibilityLabel, testID: 'budget-card' },
      children,
    );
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

const base: CardInput = {
  name: 'Food',
  spent: 200,
  limit: 500,
  remaining: 300,
  utilizationPercent: 40,
  status: 'normal',
};

function lastCard(): CardProps {
  const card = mockCards.at(-1);
  if (!card) {
    throw new Error('BudgetProgressCard did not render a card');
  }
  return card;
}

function lastBar(): BarProps {
  const bar = mockBars.at(-1);
  if (!bar) {
    throw new Error('BudgetProgressCard did not render a progress bar');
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

function amounts(spent: number, limit: number, currency: 'MYR' = 'MYR'): string {
  return `${formatCurrency(spent, currency)} / ${formatCurrency(limit, currency)}`;
}

describe('BudgetProgressCard', () => {
  beforeEach(() => {
    mockCards.length = 0;
    mockTexts.length = 0;
    mockBars.length = 0;
    theme.dark = false;
  });

  it('shows the category, spent amount, and remaining footer', async () => {
    const view = await render(<BudgetProgressCard {...base} />);
    const spentLabel = amounts(base.spent, base.limit);
    const footer = `${formatCurrency(base.remaining, 'MYR')} remaining · ${formatUtilizationPercent(40)}`;

    expect(view.getByText('Food')).toBeTruthy();
    expect(view.getByText(spentLabel)).toBeTruthy();
    expect(view.getByText(footer)).toBeTruthy();
    expect(view.getByText(BUDGET_STATUS_LABELS.normal)).toBeTruthy();
    expect(textByValue('Food')).toMatchObject({ variant: 'titleMedium', numberOfLines: 1 });
    expect(StyleSheet.flatten(textByValue('Food').style as never)).toEqual({ flex: 1 });
    expect(StyleSheet.flatten(textByValue(spentLabel).style as never)).toEqual({
      color: theme.colors.onSurfaceVariant,
    });
    expect(StyleSheet.flatten(textByValue(footer).style as never)).toEqual({
      flex: 1,
      color: theme.colors.onSurfaceVariant,
    });
    expect(StyleSheet.flatten(textByValue(BUDGET_STATUS_LABELS.normal).style as never)).toEqual({
      color: theme.colors.secondary,
    });
  });

  it('uses an explicit currency', async () => {
    const view = await render(<BudgetProgressCard {...base} currency="MYR" />);

    expect(view.getByText(amounts(base.spent, base.limit, 'MYR'))).toBeTruthy();
  });

  it('renders an elevated card on the raised surface', async () => {
    await render(<BudgetProgressCard {...base} />);

    expect(lastCard().mode).toBe('elevated');
    expect(StyleSheet.flatten(lastCard().style as never)).toEqual({
      borderRadius: radii.lg,
      backgroundColor: theme.colors.elevation.level1,
    });
  });

  it('describes the budget for assistive technology', async () => {
    await render(<BudgetProgressCard {...base} />);

    expect(lastCard().accessibilityLabel).toBe(
      `Food budget ${formatCurrency(200, 'MYR')} of ${formatCurrency(500, 'MYR')}, ${BUDGET_STATUS_LABELS.normal}`,
    );
  });

  describe('progress', () => {
    it('fills the bar from the utilization and colors a normal budget with the secondary color', async () => {
      await render(<BudgetProgressCard {...base} />);

      expect(lastBar()).toMatchObject({
        progress: getBudgetProgressFill(40),
        color: theme.colors.secondary,
      });
      expect(StyleSheet.flatten(lastBar().style as never)).toEqual({
        height: 8,
        borderRadius: radii.full,
        marginBottom: spacing.sm,
      });
    });

    it('caps the bar at full when spending is past the limit', async () => {
      await render(<BudgetProgressCard {...base} utilizationPercent={150} status="over" />);

      expect(lastBar().progress).toBe(1);
    });

    it('shows an empty bar for zero or unusable utilization', async () => {
      await render(<BudgetProgressCard {...base} utilizationPercent={0} />);
      expect(lastBar().progress).toBe(0);

      await render(<BudgetProgressCard {...base} utilizationPercent={-10} />);
      expect(lastBar().progress).toBe(0);

      await render(<BudgetProgressCard {...base} utilizationPercent={Number.NaN} />);
      expect(lastBar().progress).toBe(0);
    });
  });

  describe('status colors', () => {
    it('uses the tertiary color when the limit is approaching', async () => {
      const view = await render(<BudgetProgressCard {...base} status="approaching" />);

      expect(lastBar().color).toBe(theme.colors.tertiary);
      expect(view.getByText(BUDGET_STATUS_LABELS.approaching)).toBeTruthy();
      expect(
        StyleSheet.flatten(textByValue(BUDGET_STATUS_LABELS.approaching).style as never),
      ).toEqual({ color: theme.colors.tertiary });
    });

    it('uses the error color when the budget is almost exhausted', async () => {
      await render(<BudgetProgressCard {...base} status="critical" />);

      expect(lastBar().color).toBe(theme.colors.error);
      expect(StyleSheet.flatten(textByValue(BUDGET_STATUS_LABELS.critical).style as never)).toEqual(
        { color: theme.colors.error },
      );
    });

    it('uses the expense color when the budget is over', async () => {
      const view = await render(
        <BudgetProgressCard {...base} status="over" remaining={-80} utilizationPercent={116} />,
      );
      const spentLabel = amounts(base.spent, base.limit);

      expect(lastBar().color).toBe(financeColors.light.expense);
      expect(StyleSheet.flatten(textByValue(spentLabel).style as never)).toEqual({
        color: financeColors.light.expense,
      });
      expect(view.getByText(`Over by ${formatCurrency(80, 'MYR')}`)).toBeTruthy();
    });

    it('uses the dark expense color in dark mode', async () => {
      theme.dark = true;
      await render(<BudgetProgressCard {...base} status="over" remaining={-80} />);

      expect(lastBar().color).toBe(financeColors.dark.expense);
    });
  });

  describe('footer', () => {
    it('says spending was recorded when there is no limit but there is spending', async () => {
      const view = await render(
        <BudgetProgressCard {...base} limit={0} spent={25} remaining={-25} status="normal" />,
      );

      expect(view.getByText('No budget set — spending recorded')).toBeTruthy();
    });

    it('says no amount is set when the limit and spending are both zero', async () => {
      const view = await render(
        <BudgetProgressCard
          {...base}
          limit={0}
          spent={0}
          remaining={0}
          utilizationPercent={0}
          status="normal"
        />,
      );

      expect(view.getByText('No budget amount set')).toBeTruthy();
    });

    it('reports how far over the budget is before the empty-limit message', async () => {
      const view = await render(
        <BudgetProgressCard {...base} limit={0} spent={25} remaining={-25} status="over" />,
      );

      expect(view.getByText(`Over by ${formatCurrency(25, 'MYR')}`)).toBeTruthy();
      expect(view.queryByText('No budget set — spending recorded')).toBeNull();
    });
  });

  describe('press', () => {
    it('is not a button when it has no press handler', async () => {
      const view = await render(<BudgetProgressCard {...base} />);

      expect(lastCard().onPress).toBeUndefined();
      expect(lastCard().accessibilityRole).toBeUndefined();
      expect(view.queryByRole('button')).toBeNull();
    });

    it('is a button and calls the press handler', async () => {
      const onPress = jest.fn();
      const view = await render(<BudgetProgressCard {...base} onPress={onPress} />);

      expect(lastCard().accessibilityRole).toBe('button');
      await fireEvent.press(view.getByRole('button'));

      expect(onPress).toHaveBeenCalledTimes(1);
    });
  });
});
