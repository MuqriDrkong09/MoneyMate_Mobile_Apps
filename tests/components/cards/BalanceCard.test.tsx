import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { BalanceCard } from '@/components/cards/BalanceCard';
import { financeColors, iconSizes, radii, spacing } from '@/theme';
import { formatCurrency } from '@/utils/currency';

interface CardProps {
  style?: unknown;
  mode?: string;
  onPress?: () => void;
  accessibilityRole?: string;
}

interface TextProps {
  children?: ReactNode;
  variant?: string;
  style?: unknown;
}

const mockCards: CardProps[] = [];
const mockTexts: TextProps[] = [];
const theme = {
  dark: false,
  colors: {
    elevation: { level2: '#E2E8F0' },
    onSurface: '#0F172A',
    onSurfaceVariant: '#64748B',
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
    ...props
  }: CardProps & { children?: ReactNode }) {
    mockCards.push({ onPress, accessibilityRole, ...props });
    return React.createElement(
      Pressable,
      { onPress, accessibilityRole, testID: 'balance-card' },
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
    Text: ({ children, variant, style }: TextProps) => {
      mockTexts.push({ children, variant, style });
      return React.createElement(Text, { style }, children);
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

function lastCard(): CardProps {
  const card = mockCards.at(-1);
  if (!card) {
    throw new Error('BalanceCard did not render a card');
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

function textByValue(value: string): TextProps {
  const text = mockTexts.find((entry) => textContent(entry.children) === value);
  if (!text) {
    throw new Error(`Text "${value}" was not rendered`);
  }
  return text;
}

describe('BalanceCard', () => {
  beforeEach(() => {
    mockCards.length = 0;
    mockTexts.length = 0;
    theme.dark = false;
  });

  it('shows the default title and a formatted MYR balance', async () => {
    const view = await render(<BalanceCard balance={1234.5} />);
    const amount = formatCurrency(1234.5, 'MYR');

    expect(view.getByText('Current balance')).toBeTruthy();
    expect(view.getByText(amount)).toBeTruthy();
    expect(textByValue('Current balance')).toMatchObject({
      variant: 'labelLarge',
    });
    expect(StyleSheet.flatten(textByValue('Current balance').style as never)).toEqual({
      color: theme.colors.onSurfaceVariant,
    });
    expect(textByValue(amount).variant).toBe('displaySmall');
    expect(StyleSheet.flatten(textByValue(amount).style as never)).toEqual({
      marginTop: spacing.sm,
      marginBottom: spacing.xs,
      color: theme.colors.onSurface,
    });
  });

  it('uses an explicit currency and title', async () => {
    const view = await render(<BalanceCard balance={10} currency="MYR" title="Savings" />);

    expect(view.getByText('Savings')).toBeTruthy();
    expect(view.getByText(formatCurrency(10, 'MYR'))).toBeTruthy();
  });

  it('renders an elevated card on the theme surface', async () => {
    await render(<BalanceCard balance={10} />);

    expect(lastCard().mode).toBe('elevated');
    expect(StyleSheet.flatten(lastCard().style as never)).toEqual({
      borderRadius: radii.lg,
      backgroundColor: theme.colors.elevation.level2,
    });
  });

  describe('press', () => {
    it('is not a button when it has no press handler', async () => {
      const view = await render(<BalanceCard balance={10} />);

      expect(lastCard().onPress).toBeUndefined();
      expect(lastCard().accessibilityRole).toBeUndefined();
      expect(view.queryByRole('button')).toBeNull();
    });

    it('is a button and calls the press handler', async () => {
      const onPress = jest.fn();
      const view = await render(<BalanceCard balance={10} onPress={onPress} />);

      expect(lastCard().accessibilityRole).toBe('button');
      await fireEvent.press(view.getByRole('button'));

      expect(onPress).toHaveBeenCalledTimes(1);
    });
  });

  describe('trend', () => {
    it('hides the trend when none is given', async () => {
      const view = await render(<BalanceCard balance={10} />);

      expect(view.queryByText('vs last month')).toBeNull();
      expect(view.queryByText(/trending-/)).toBeNull();
    });

    it('shows a rising trend in the income color', async () => {
      const view = await render(<BalanceCard balance={10} trendPercent={12.34} />);

      expect(
        view.getByText(`trending-up|${financeColors.light.income}|${iconSizes.md}`),
      ).toBeTruthy();
      expect(view.getByText('+12.3%')).toBeTruthy();
      expect(view.getByText('vs last month')).toBeTruthy();
      expect(StyleSheet.flatten(textByValue('+12.3%').style as never)).toEqual({
        color: financeColors.light.income,
      });
      expect(textByValue('vs last month').variant).toBe('bodySmall');
    });

    it('treats zero as a rising trend', async () => {
      const view = await render(<BalanceCard balance={10} trendPercent={0} />);

      expect(view.getByText('+0.0%')).toBeTruthy();
      expect(
        view.getByText(new RegExp(`trending-up\\|${financeColors.light.income}`)),
      ).toBeTruthy();
    });

    it('shows a falling trend in the expense color', async () => {
      const view = await render(<BalanceCard balance={10} trendPercent={-4.26} />);

      expect(
        view.getByText(`trending-down|${financeColors.light.expense}|${iconSizes.md}`),
      ).toBeTruthy();
      expect(view.getByText('-4.3%')).toBeTruthy();
      expect(StyleSheet.flatten(textByValue('-4.3%').style as never)).toEqual({
        color: financeColors.light.expense,
      });
    });

    it('uses the dark finance colors in dark mode', async () => {
      theme.dark = true;
      const view = await render(<BalanceCard balance={10} trendPercent={-1} />);

      expect(
        view.getByText(`trending-down|${financeColors.dark.expense}|${iconSizes.md}`),
      ).toBeTruthy();
      expect(StyleSheet.flatten(textByValue('-1.0%').style as never)).toEqual({
        color: financeColors.dark.expense,
      });
    });
  });

  describe('subtitle', () => {
    it('shows a subtitle under the balance', async () => {
      const view = await render(<BalanceCard balance={10} subtitle="Across all accounts" />);

      expect(view.getByText('Across all accounts')).toBeTruthy();
      expect(textByValue('Across all accounts').variant).toBe('bodyMedium');
      expect(StyleSheet.flatten(textByValue('Across all accounts').style as never)).toEqual({
        marginTop: spacing.sm,
        color: theme.colors.onSurfaceVariant,
      });
    });

    it('hides an empty subtitle', async () => {
      const view = await render(<BalanceCard balance={10} subtitle="" />);

      expect(view.queryByText('')).toBeNull();
      expect(mockTexts.some((entry) => entry.variant === 'bodyMedium')).toBe(false);
    });
  });
});
