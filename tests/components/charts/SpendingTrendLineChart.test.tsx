import { type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { SpendingTrendLineChart } from '@/components/charts/SpendingTrendLineChart';
import type { TrendPoint } from '@/features/analytics/types';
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

interface PointDatum {
  value: number;
  label: string;
  labelTextStyle: { color: string; fontSize: number };
}

interface LineProps {
  data: PointDatum[];
  height?: number;
  spacing?: number;
  thickness?: number;
  color?: string;
  hideDataPoints?: boolean;
  dataPointsColor?: string;
  dataPointsRadius?: number;
  startFillColor?: string;
  endFillColor?: string;
  startOpacity?: number;
  endOpacity?: number;
  areaChart?: boolean;
  rulesColor?: string;
  yAxisColor?: string;
  xAxisColor?: string;
  yAxisTextStyle?: { fontSize?: number; color?: string };
  noOfSections?: number;
  maxValue?: number;
  isAnimated?: boolean;
  animationDuration?: number;
}

const mockCards: CardProps[] = [];
const mockTexts: TextProps[] = [];
const mockLineProps: { current: LineProps | null } = { current: null };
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
    return React.createElement(View, { testID: 'spending-trend-card' }, children);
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
    LineChart: (props: LineProps) => {
      mockLineProps.current = props;
      return React.createElement(View, { testID: 'line-chart' });
    },
  };
});

const monday: TrendPoint = { label: 'Mon', value: 40 };
const tuesday: TrendPoint = { label: 'Tue', value: 100 };

function totalOf(points: TrendPoint[]): number {
  return points.reduce((sum, point) => sum + point.value, 0);
}

function summary(points: TrendPoint[], currency: SupportedCurrency = 'MYR'): string {
  return `Total expenses ${formatCurrency(totalOf(points), currency)}`;
}

function expectedMax(points: TrendPoint[]): number {
  return Math.max(1, ...points.map((point) => point.value)) * 1.15;
}

function expectedData(points: TrendPoint[]): PointDatum[] {
  return points.map((point) => ({
    value: point.value,
    label: point.label,
    labelTextStyle: { color: theme.colors.onSurfaceVariant, fontSize: 10 },
  }));
}

function chart(): LineProps {
  if (!mockLineProps.current) {
    throw new Error('SpendingTrendLineChart did not render a line chart');
  }
  return mockLineProps.current;
}

function lastCard(): CardProps {
  const card = mockCards.at(-1);
  if (!card) {
    throw new Error('SpendingTrendLineChart did not render a card');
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

function pointsOf(count: number, value = 1): TrendPoint[] {
  return Array.from({ length: count }, (_, index) => ({
    label: `P${index + 1}`,
    value,
  }));
}

describe('SpendingTrendLineChart', () => {
  beforeEach(() => {
    mockCards.length = 0;
    mockTexts.length = 0;
    mockLineProps.current = null;
    theme.dark = false;
  });

  it.each([
    ['there are no periods', []],
    [
      'every amount is zero',
      [
        { label: 'Mon', value: 0 },
        { label: 'Tue', value: 0 },
      ],
    ],
    [
      'the amounts cancel out',
      [
        { label: 'Mon', value: 12 },
        { label: 'Tue', value: -12 },
      ],
    ],
  ])('renders nothing when %s', async (_name, points) => {
    const view = await render(<SpendingTrendLineChart points={points} />);

    expect(view.toJSON()).toBeNull();
    expect(view.queryByText('Spending trend')).toBeNull();
    expect(mockCards).toHaveLength(0);
    expect(mockLineProps.current).toBeNull();
  });

  it('shows the title, total, and one point per period', async () => {
    const points = [monday, tuesday];
    const view = await render(<SpendingTrendLineChart points={points} />);

    expect(view.getByText('Spending trend')).toBeTruthy();
    expect(view.getByText(summary(points))).toBeTruthy();
    expect(textByValueAndVariant('Spending trend', 'titleMedium')).toBeTruthy();
    expect(
      StyleSheet.flatten(textByValueAndVariant(summary(points), 'bodySmall').style as never),
    ).toEqual({ color: theme.colors.onSurfaceVariant, marginTop: spacing.xs });
    expect(chart().data).toEqual(expectedData(points));
    expect(chart().maxValue).toBe(expectedMax(points));
    expect(StyleSheet.flatten(view.getByTestId('line-chart').parent?.props.style)).toEqual({
      marginTop: spacing.lg,
      overflow: 'hidden',
    });
  });

  it('uses an explicit currency', async () => {
    const view = await render(<SpendingTrendLineChart points={[monday]} currency="MYR" />);

    expect(view.getByText(summary([monday], 'MYR'))).toBeTruthy();
  });

  it('renders an elevated card on the raised surface', async () => {
    await render(<SpendingTrendLineChart points={[monday]} />);

    expect(lastCard().mode).toBe('elevated');
    expect(StyleSheet.flatten(lastCard().style as never)).toEqual({
      borderRadius: radii.lg,
      backgroundColor: theme.colors.elevation.level1,
    });
  });

  it('configures the area line chart', async () => {
    const points = [monday, tuesday];
    await render(<SpendingTrendLineChart points={points} />);

    expect(chart()).toMatchObject({
      height: 180,
      spacing: 140,
      thickness: 3,
      color: financeColors.light.expense,
      hideDataPoints: false,
      dataPointsColor: financeColors.light.expense,
      dataPointsRadius: 4,
      startFillColor: financeColors.light.expense,
      endFillColor: theme.colors.elevation.level1,
      startOpacity: 0.25,
      endOpacity: 0.02,
      areaChart: true,
      rulesColor: theme.colors.outlineVariant,
      yAxisColor: theme.colors.outlineVariant,
      xAxisColor: theme.colors.outlineVariant,
      yAxisTextStyle: { fontSize: 10, color: theme.colors.onSurfaceVariant },
      noOfSections: 4,
      maxValue: expectedMax(points),
      isAnimated: true,
      animationDuration: 500,
    });
  });

  it.each([
    [1, 280],
    [10, 28],
    [11, 28],
  ])('spaces %i points %i apart', async (count, pointSpacing) => {
    await render(<SpendingTrendLineChart points={pointsOf(count)} />);

    expect(chart().spacing).toBe(pointSpacing);
    expect(chart().data).toHaveLength(count);
  });

  it('keeps a zero period when another period has spending', async () => {
    const points = [
      { label: 'Mon', value: 0 },
      { label: 'Tue', value: 40 },
    ];
    const view = await render(<SpendingTrendLineChart points={points} />);

    expect(view.getByText(summary(points))).toBeTruthy();
    expect(chart().data).toEqual(expectedData(points));
  });

  it('floors the chart scale at 1 when every amount is below 1', async () => {
    const points = [{ label: 'Week', value: 0.4 }];
    await render(<SpendingTrendLineChart points={points} />);

    expect(chart().maxValue).toBe(1.15);
    expect(chart().data.map((point) => point.value)).toEqual([0.4]);
  });

  it('renders a trend whose total is negative', async () => {
    const points = [{ label: 'Mon', value: -5 }];
    const view = await render(<SpendingTrendLineChart points={points} />);

    expect(view.getByText(summary(points))).toBeTruthy();
    expect(chart().maxValue).toBe(expectedMax(points));
    expect(chart().data).toEqual(expectedData(points));
  });

  it('uses the dark expense color in dark mode', async () => {
    theme.dark = true;
    await render(<SpendingTrendLineChart points={[monday]} />);

    expect(chart()).toMatchObject({
      color: financeColors.dark.expense,
      dataPointsColor: financeColors.dark.expense,
      startFillColor: financeColors.dark.expense,
      endFillColor: theme.colors.elevation.level1,
    });
  });
});
