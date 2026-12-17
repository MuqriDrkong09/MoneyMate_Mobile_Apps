import type { ReactElement } from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { render } from '@testing-library/react-native';

import { TransactionCard } from '@/components/cards/TransactionCard';
import { financeColors, iconSizes, radii, spacing } from '@/theme';
import { formatCurrency } from '@/utils/currency';

interface TextProps {
  children?: unknown;
  variant?: string;
  numberOfLines?: number;
  style?: unknown;
}

const mockTexts: TextProps[] = [];
const theme = {
  dark: false,
  colors: {
    elevation: { level1: '#F1F5F9' },
    onSurfaceVariant: '#64748B',
    secondaryContainer: '#DBEAFE',
    onSecondaryContainer: '#1E3A5F',
  },
};

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    ...jest.requireActual('react-native-paper'),
    useTheme: () => theme,
    Text: ({ children, variant, numberOfLines, style }: TextProps) => {
      mockTexts.push({ children, variant, numberOfLines, style });
      return React.createElement(Text, { style, numberOfLines }, children);
    },
  };
});

jest.mock('@expo/vector-icons', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    MaterialCommunityIcons: ({
      name,
      color,
      size,
    }: {
      name: string;
      color: string;
      size: number;
    }) => React.createElement(Text, null, `${name}|${color}|${size}`),
  };
});

function textContent(children: unknown): string {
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

function displayedAmount(type: 'income' | 'expense', amount: number): string {
  const signed = type === 'income' ? amount : -Math.abs(amount);
  return `${type === 'income' ? '+' : ''}${formatCurrency(signed, 'MYR')}`;
}

function renderedRow(element: ReactElement) {
  let renderer: TestRenderer.ReactTestRenderer | undefined;
  act(() => {
    renderer = TestRenderer.create(element);
  });
  if (!renderer) {
    throw new Error('TransactionCard did not render');
  }
  const row = renderer.root.findAll(
    (node) => typeof node.props.accessibilityLabel === 'string' && node.props.style != null,
  )[0];
  if (!row) {
    throw new Error('TransactionCard did not render a row');
  }
  return row;
}

function rowStyle(element: ReactElement, pressed: boolean): ViewStyle {
  const style = renderedRow(element).props.style as (state: {
    pressed: boolean;
  }) => StyleProp<ViewStyle>;
  return StyleSheet.flatten(style({ pressed })) ?? {};
}

describe('TransactionCard', () => {
  beforeEach(() => {
    mockTexts.length = 0;
    theme.dark = false;
  });

  it('shows the title, category, date, and a positive income amount', async () => {
    const view = await render(
      <TransactionCard
        title="Salary"
        category="Income"
        amount={2500}
        type="income"
        dateLabel="17 Dec"
      />,
    );
    const amount = displayedAmount('income', 2500);

    expect(view.getByText('Salary')).toBeTruthy();
    expect(view.getByText('Income · 17 Dec')).toBeTruthy();
    expect(view.getByText(amount)).toBeTruthy();
    expect(textByValue('Salary')).toMatchObject({ variant: 'titleMedium', numberOfLines: 1 });
    expect(textByValue('Income · 17 Dec')).toMatchObject({
      variant: 'bodySmall',
      numberOfLines: 1,
    });
    expect(StyleSheet.flatten(textByValue('Income · 17 Dec').style as never)).toEqual({
      color: theme.colors.onSurfaceVariant,
    });
    expect(StyleSheet.flatten(textByValue(amount).style as never)).toEqual({
      color: financeColors.light.income,
    });
  });

  it('uses an explicit currency', async () => {
    const view = await render(
      <TransactionCard
        title="Salary"
        category="Income"
        amount={10}
        type="income"
        dateLabel="17 Dec"
        currency="MYR"
      />,
    );

    expect(view.getByText(displayedAmount('income', 10))).toBeTruthy();
  });

  describe('amount sign', () => {
    it('keeps a negative income amount negative and still prefixes +', async () => {
      const view = await render(
        <TransactionCard
          title="Refund"
          category="Income"
          amount={-15}
          type="income"
          dateLabel="17 Dec"
        />,
      );

      expect(view.getByText(`+${formatCurrency(-15, 'MYR')}`)).toBeTruthy();
    });

    it('shows an expense as a negative amount in the expense color', async () => {
      const view = await render(
        <TransactionCard
          title="Lunch"
          category="Food"
          amount={18.5}
          type="expense"
          dateLabel="Today"
        />,
      );
      const amount = displayedAmount('expense', 18.5);

      expect(amount.startsWith('+')).toBe(false);
      expect(view.getByText(amount)).toBeTruthy();
      expect(view.getByText('Food · Today')).toBeTruthy();
      expect(StyleSheet.flatten(textByValue(amount).style as never)).toEqual({
        color: financeColors.light.expense,
      });
    });

    it('uses the absolute value when an expense amount is already negative', async () => {
      const view = await render(
        <TransactionCard
          title="Lunch"
          category="Food"
          amount={-18.5}
          type="expense"
          dateLabel="Today"
        />,
      );

      expect(view.getByText(displayedAmount('expense', 18.5))).toBeTruthy();
    });

    it('uses the dark finance colors in dark mode', async () => {
      theme.dark = true;
      const view = await render(
        <TransactionCard
          title="Lunch"
          category="Food"
          amount={18.5}
          type="expense"
          dateLabel="Today"
        />,
      );

      expect(
        StyleSheet.flatten(textByValue(displayedAmount('expense', 18.5)).style as never),
      ).toEqual({
        color: financeColors.dark.expense,
      });
      expect(view.getByText(displayedAmount('expense', 18.5))).toBeTruthy();
    });
  });

  describe('icon', () => {
    it('uses the income arrow when no icon is given', async () => {
      const view = await render(
        <TransactionCard
          title="Salary"
          category="Income"
          amount={10}
          type="income"
          dateLabel="17 Dec"
        />,
      );

      expect(
        view.getByText(`arrow-down-left|${theme.colors.onSecondaryContainer}|${iconSizes.lg}`),
      ).toBeTruthy();
    });

    it('uses the expense arrow when no icon is given', async () => {
      const view = await render(
        <TransactionCard
          title="Lunch"
          category="Food"
          amount={10}
          type="expense"
          dateLabel="Today"
        />,
      );

      expect(
        view.getByText(`arrow-up-right|${theme.colors.onSecondaryContainer}|${iconSizes.lg}`),
      ).toBeTruthy();
    });

    it('uses a provided icon instead of the default', async () => {
      const view = await render(
        <TransactionCard
          title="Lunch"
          category="Food"
          amount={10}
          type="expense"
          dateLabel="Today"
          icon="cart-outline"
        />,
      );

      expect(
        view.getByText(`cart-outline|${theme.colors.onSecondaryContainer}|${iconSizes.lg}`),
      ).toBeTruthy();
      expect(view.queryByText(/arrow-up-right/)).toBeNull();
    });
  });

  describe('press and layout', () => {
    const salary = (
      <TransactionCard
        title="Salary"
        category="Income"
        amount={10}
        type="income"
        dateLabel="17 Dec"
      />
    );

    it('is a summary and cannot be pressed when it has no handler', () => {
      const row = renderedRow(salary);

      expect(row.props.accessibilityRole).toBe('summary');
      expect(row.props.disabled).toBe(true);
      expect(row.props.onPress).toBeUndefined();
      expect(row.props.accessibilityLabel).toBe(`Salary, ${formatCurrency(10, 'MYR')}`);
    });

    it('describes the absolute amount even when the displayed amount is negative', () => {
      const row = renderedRow(
        <TransactionCard
          title="Lunch"
          category="Food"
          amount={-18.5}
          type="expense"
          dateLabel="Today"
        />,
      );

      expect(row.props.accessibilityLabel).toBe(`Lunch, ${formatCurrency(18.5, 'MYR')}`);
    });

    it('is a button and calls the press handler', () => {
      const onPress = jest.fn();
      const row = renderedRow(
        <TransactionCard
          title="Salary"
          category="Income"
          amount={10}
          type="income"
          dateLabel="17 Dec"
          onPress={onPress}
        />,
      );

      expect(row.props.accessibilityRole).toBe('button');
      expect(row.props.disabled).toBe(false);
      row.props.onPress();

      expect(onPress).toHaveBeenCalledTimes(1);
    });

    it('dims the row while it is pressed and restores it afterward', () => {
      expect(rowStyle(salary, false)).toMatchObject({
        opacity: 1,
        backgroundColor: theme.colors.elevation.level1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.lg,
        borderRadius: radii.md,
      });
      expect(rowStyle(salary, true).opacity).toBe(0.85);
    });
  });
});
