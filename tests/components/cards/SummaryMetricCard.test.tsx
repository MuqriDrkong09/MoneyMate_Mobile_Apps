import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { SummaryMetricCard } from '@/components/cards/SummaryMetricCard';
import { iconSizes, radii, spacing } from '@/theme';
import { formatCurrency, formatSignedCurrency } from '@/utils/currency';

interface CardProps {
  style?: unknown;
  mode?: string;
  accessibilityLabel?: string;
}

interface ContentProps {
  style?: unknown;
}

interface TextProps {
  children?: ReactNode;
  variant?: string;
  style?: unknown;
  numberOfLines?: number;
  adjustsFontSizeToFit?: boolean;
}

const mockCards: CardProps[] = [];
const mockContents: ContentProps[] = [];
const mockTexts: TextProps[] = [];
const theme = {
  colors: {
    elevation: { level1: '#F1F5F9' },
    onSurface: '#0F172A',
    onSurfaceVariant: '#64748B',
  },
};

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, View } = require('react-native');

  function Card({ children, accessibilityLabel, ...props }: CardProps & { children?: ReactNode }) {
    mockCards.push({ accessibilityLabel, ...props });
    return React.createElement(View, { accessibilityLabel, testID: 'metric-card' }, children);
  }
  function CardContent({ children, style }: ContentProps & { children?: ReactNode }) {
    mockContents.push({ style });
    return React.createElement(View, { style }, children);
  }
  Card.Content = CardContent;

  return {
    ...jest.requireActual('react-native-paper'),
    useTheme: () => theme,
    Card,
    Text: ({ children, variant, style, numberOfLines, adjustsFontSizeToFit }: TextProps) => {
      mockTexts.push({ children, variant, style, numberOfLines, adjustsFontSizeToFit });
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

function lastCard(): CardProps {
  const card = mockCards.at(-1);
  if (!card) {
    throw new Error('SummaryMetricCard did not render a card');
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

describe('SummaryMetricCard', () => {
  beforeEach(() => {
    mockCards.length = 0;
    mockContents.length = 0;
    mockTexts.length = 0;
  });

  it('shows the label and an absolute formatted amount', async () => {
    const amount = formatCurrency(250, 'MYR');
    const view = await render(<SummaryMetricCard label="Income" amount={250} />);

    expect(view.getByText('Income')).toBeTruthy();
    expect(view.getByText(amount)).toBeTruthy();
    expect(textByValue('Income').variant).toBe('labelLarge');
    expect(StyleSheet.flatten(textByValue('Income').style as never)).toEqual({
      flex: 1,
      color: theme.colors.onSurfaceVariant,
    });
    expect(textByValue(amount)).toMatchObject({
      variant: 'titleLarge',
      numberOfLines: 1,
      adjustsFontSizeToFit: true,
    });
    expect(StyleSheet.flatten(textByValue(amount).style as never)).toEqual({
      color: theme.colors.onSurface,
      marginTop: spacing.xs,
    });
  });

  it('uses an explicit currency', async () => {
    const view = await render(<SummaryMetricCard label="Income" amount={10} currency="MYR" />);

    expect(view.getByText(formatCurrency(10, 'MYR'))).toBeTruthy();
  });

  it('shows a negative amount as a positive value when it is not signed', async () => {
    const view = await render(<SummaryMetricCard label="Expense" amount={-86.4} />);

    expect(view.getByText(formatCurrency(86.4, 'MYR'))).toBeTruthy();
    expect(view.queryByText(formatSignedCurrency(-86.4, 'MYR'))).toBeNull();
  });

  describe('signed amounts', () => {
    it('prefixes a positive amount with +', async () => {
      const formatted = formatSignedCurrency(120, 'MYR');
      const view = await render(<SummaryMetricCard label="Net" amount={120} signed />);

      expect(formatted.startsWith('+')).toBe(true);
      expect(view.getByText(formatted)).toBeTruthy();
    });

    it('prefixes a negative amount with -', async () => {
      const formatted = formatSignedCurrency(-45.5, 'MYR');
      const view = await render(<SummaryMetricCard label="Net" amount={-45.5} signed />);

      expect(formatted.startsWith('-')).toBe(true);
      expect(view.getByText(formatted)).toBeTruthy();
    });

    it('does not add a sign to zero', async () => {
      const formatted = formatSignedCurrency(0, 'MYR');
      const view = await render(<SummaryMetricCard label="Net" amount={0} signed />);

      expect(formatted).toBe(formatCurrency(0, 'MYR'));
      expect(view.getByText(formatted)).toBeTruthy();
    });
  });

  describe('color', () => {
    it('uses the surface text color by default', async () => {
      const amount = formatCurrency(10, 'MYR');
      await render(<SummaryMetricCard label="Income" amount={10} />);

      expect(StyleSheet.flatten(textByValue(amount).style as never)).toMatchObject({
        color: theme.colors.onSurface,
      });
    });

    it('uses an explicit color for the amount and the icon', async () => {
      const amount = formatCurrency(10, 'MYR');
      const view = await render(
        <SummaryMetricCard label="Income" amount={10} color="#0D9488" icon="arrow-down" />,
      );

      expect(StyleSheet.flatten(textByValue(amount).style as never)).toMatchObject({
        color: '#0D9488',
      });
      expect(view.getByText(`arrow-down|#0D9488|${iconSizes.md}`)).toBeTruthy();
    });
  });

  describe('icon', () => {
    it('hides the icon when none is given', async () => {
      const view = await render(<SummaryMetricCard label="Income" amount={10} />);

      expect(view.queryByText(/\|/)).toBeNull();
    });

    it('shows the named icon at the medium size', async () => {
      const view = await render(<SummaryMetricCard label="Income" amount={10} icon="arrow-down" />);

      expect(view.getByText(`arrow-down|${theme.colors.onSurface}|${iconSizes.md}`)).toBeTruthy();
    });
  });

  describe('layout', () => {
    it('renders an elevated card that can share a row', async () => {
      await render(<SummaryMetricCard label="Income" amount={10} />);

      expect(lastCard().mode).toBe('elevated');
      expect(StyleSheet.flatten(lastCard().style as never)).toEqual({
        flex: 1,
        borderRadius: radii.lg,
        backgroundColor: theme.colors.elevation.level1,
      });
      expect(lastCard().accessibilityLabel).toBe(`Income ${formatCurrency(10, 'MYR')}`);
    });

    it('uses the regular content padding by default', async () => {
      await render(<SummaryMetricCard label="Income" amount={10} />);

      expect(mockContents.at(-1)?.style).toBeUndefined();
    });

    it('uses the compact content padding and a smaller amount', async () => {
      const amount = formatCurrency(10, 'MYR');
      await render(<SummaryMetricCard label="Income" amount={10} compact />);

      expect(StyleSheet.flatten(mockContents.at(-1)?.style as never)).toEqual({
        paddingVertical: spacing.sm,
      });
      expect(textByValue(amount).variant).toBe('titleMedium');
    });
  });
});
