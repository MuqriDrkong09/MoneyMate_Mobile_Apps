import { type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, within, type RenderResult } from '@testing-library/react-native';

import { ExpenseCategoryPieChart } from '@/components/charts/ExpenseCategoryPieChart';
import type { CategoryBreakdownItem } from '@/features/analytics/types';
import { radii, spacing } from '@/theme';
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

interface PieSlice {
  value: number;
  color: string;
  focused: boolean;
  onPress: () => void;
  tooltipComponent: () => ReactNode;
}

interface PieProps {
  data: PieSlice[];
  donut?: boolean;
  radius?: number;
  innerRadius?: number;
  innerCircleColor?: string;
  showText?: boolean;
  focusOnPress?: boolean;
  toggleFocusOnPress?: boolean;
  extraRadius?: number;
  sectionAutoFocus?: boolean;
  showTooltip?: boolean;
  tooltipBackgroundColor?: string;
  tooltipBorderRadius?: number;
  centerLabelComponent?: () => ReactNode;
}

const mockCards: CardProps[] = [];
const mockTexts: TextProps[] = [];
const mockPieProps: { current: PieProps | null } = { current: null };
const theme = {
  dark: false,
  colors: {
    elevation: { level1: '#F1F5F9' },
    onSurfaceVariant: '#64748B',
    inverseSurface: '#0F172A',
    inverseOnSurface: '#F8FAFC',
    secondaryContainer: '#CCFBF1',
  },
};

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, View: PaperView } = require('react-native');

  function Card({ children, ...props }: CardProps & { children?: ReactNode }) {
    mockCards.push(props);
    return React.createElement(PaperView, { testID: 'expense-pie-card' }, children);
  }
  function CardContent({ children }: { children?: ReactNode }) {
    return React.createElement(PaperView, null, children);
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
  const { Pressable, View: ChartView } = require('react-native');

  return {
    PieChart: (props: PieProps) => {
      mockPieProps.current = props;
      return React.createElement(
        ChartView,
        { testID: 'pie-chart' },
        props.centerLabelComponent?.(),
        props.data.map((slice, index) =>
          React.createElement(
            ChartView,
            { key: `tooltip-${index}`, testID: `tooltip-${index}` },
            slice.tooltipComponent(),
          ),
        ),
        props.data.map((slice, index) =>
          React.createElement(Pressable, {
            key: `slice-${index}`,
            accessibilityLabel: `slice-${index}`,
            onPress: slice.onPress,
          }),
        ),
      );
    },
  };
});

const food: CategoryBreakdownItem = {
  categoryId: 'food',
  name: 'Food',
  amount: 200,
  percent: 80.6,
  color: '#DC2626',
};

const rent: CategoryBreakdownItem = {
  categoryId: 'rent',
  name: 'Rent',
  amount: 50,
  percent: 20,
  color: '#1E3A5F',
};

const legendRowStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: spacing.sm,
  paddingVertical: spacing.xs,
  paddingHorizontal: spacing.sm,
};

function wholePercent(percent: number): string {
  return `${percent.toFixed(0)}%`;
}

function totalOf(items: CategoryBreakdownItem[]): number {
  return items.reduce((sum, item) => sum + item.amount, 0);
}

function totalLabel(items: CategoryBreakdownItem[], currency: SupportedCurrency = 'MYR'): string {
  return `Total expenses ${formatCurrency(totalOf(items), currency)}`;
}

function selectedLabel(item: CategoryBreakdownItem, currency: SupportedCurrency = 'MYR'): string {
  return `${item.name}, ${item.percent.toFixed(0)} percent, ${formatCurrency(item.amount, currency)}. Double tap to show total.`;
}

function tooltipDetail(item: CategoryBreakdownItem, currency: SupportedCurrency = 'MYR'): string {
  return `${wholePercent(item.percent)} · ${formatCurrency(item.amount, currency)}`;
}

function pie(): PieProps {
  if (!mockPieProps.current) {
    throw new Error('ExpenseCategoryPieChart did not render a pie chart');
  }
  return mockPieProps.current;
}

function lastCard(): CardProps {
  const card = mockCards.at(-1);
  if (!card) {
    throw new Error('ExpenseCategoryPieChart did not render a card');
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

function legendButtons(view: RenderResult) {
  return view
    .getAllByRole('button')
    .filter((node) => typeof node.props.accessibilityState?.selected === 'boolean');
}

function legendButton(view: RenderResult, name: string) {
  const button = legendButtons(view).find((node) => within(node).queryByText(name));
  if (!button) {
    throw new Error(`Legend button "${name}" was not rendered`);
  }
  return button;
}

function swatchStyle(button: ReturnType<typeof legendButtons>[number]) {
  const swatch = button.queryAll((node) => StyleSheet.flatten(node.props.style)?.width === 10)[0];
  if (!swatch) {
    throw new Error('Category swatch was not rendered');
  }
  return StyleSheet.flatten(swatch.props.style);
}

describe('ExpenseCategoryPieChart', () => {
  beforeEach(() => {
    mockCards.length = 0;
    mockTexts.length = 0;
    mockPieProps.current = null;
    theme.dark = false;
  });

  it('renders nothing when there are no categories', async () => {
    const view = await render(<ExpenseCategoryPieChart items={[]} />);

    expect(view.toJSON()).toBeNull();
    expect(view.queryByText('Expenses by category')).toBeNull();
    expect(mockCards).toHaveLength(0);
    expect(mockPieProps.current).toBeNull();
  });

  it('shows the title, hint, total, and legend for each category', async () => {
    const items = [food, rent];
    const view = await render(<ExpenseCategoryPieChart items={items} />);
    const total = formatCurrency(totalOf(items), 'MYR');
    const foodButton = legendButton(view, food.name);

    expect(view.getByText('Expenses by category')).toBeTruthy();
    expect(view.getByText('Tap a slice or category to see details')).toBeTruthy();
    expect(view.getByLabelText(totalLabel(items))).toBeTruthy();
    expect(view.getByText('Total')).toBeTruthy();
    expect(view.getByText(total)).toBeTruthy();
    expect(textByValueAndVariant('Expenses by category', 'titleMedium')).toBeTruthy();
    expect(textByValueAndVariant('Total', 'labelSmall').numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(textByValueAndVariant('Total', 'labelSmall').style as never)).toEqual(
      { textAlign: 'center', color: theme.colors.onSurfaceVariant },
    );
    expect(textByValueAndVariant(total, 'labelLarge')).toMatchObject({ numberOfLines: 1 });
    expect(StyleSheet.flatten(textByValueAndVariant(total, 'labelLarge').style as never)).toEqual({
      textAlign: 'center',
    });
    expect(
      StyleSheet.flatten(
        textByValueAndVariant('Tap a slice or category to see details', 'bodySmall').style as never,
      ),
    ).toEqual({ marginTop: spacing.xs, color: theme.colors.onSurfaceVariant });
    expect(StyleSheet.flatten(view.getByLabelText(totalLabel(items)).props.style)).toEqual({
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
      maxWidth: 96,
    });

    expect(within(foodButton).getByText(food.name)).toBeTruthy();
    expect(within(foodButton).getByText(wholePercent(food.percent))).toBeTruthy();
    expect(within(foodButton).getByText(formatCurrency(food.amount, 'MYR'))).toBeTruthy();
    expect(textByValueAndVariant(food.name, 'bodySmall')).toMatchObject({ numberOfLines: 1 });
    expect(
      StyleSheet.flatten(textByValueAndVariant(food.name, 'bodySmall').style as never),
    ).toEqual({ flex: 1 });
    expect(
      StyleSheet.flatten(
        textByValueAndVariant(wholePercent(food.percent), 'labelMedium').style as never,
      ),
    ).toEqual({ marginRight: spacing.sm, color: theme.colors.onSurfaceVariant });
    expect(foodButton.props.accessibilityState).toEqual({ selected: false });
    expect(StyleSheet.flatten(foodButton.props.style)).toEqual(legendRowStyle);
    expect(swatchStyle(foodButton)).toEqual({
      width: 10,
      height: 10,
      borderRadius: radii.full,
      backgroundColor: food.color,
    });
  });

  it('uses an explicit currency', async () => {
    const view = await render(<ExpenseCategoryPieChart items={[food, rent]} currency="MYR" />);

    expect(view.getByLabelText(totalLabel([food, rent], 'MYR'))).toBeTruthy();
    expect(view.getByText(formatCurrency(food.amount, 'MYR'))).toBeTruthy();
  });

  it('renders an elevated card on the raised surface', async () => {
    await render(<ExpenseCategoryPieChart items={[food]} />);

    expect(lastCard().mode).toBe('elevated');
    expect(StyleSheet.flatten(lastCard().style as never)).toEqual({
      borderRadius: radii.lg,
      backgroundColor: theme.colors.elevation.level1,
    });
  });

  it('draws every category and focuses the pressed slice', async () => {
    const items = [food, rent];
    const view = await render(<ExpenseCategoryPieChart items={items} />);

    expect(pie()).toMatchObject({
      donut: true,
      radius: 78,
      innerRadius: 52,
      innerCircleColor: theme.colors.elevation.level1,
      showText: false,
      focusOnPress: true,
      toggleFocusOnPress: true,
      extraRadius: 6,
      sectionAutoFocus: false,
      showTooltip: true,
      tooltipBackgroundColor: theme.colors.inverseSurface,
      tooltipBorderRadius: radii.md,
    });
    expect(
      pie().data.map((slice) => ({
        value: slice.value,
        color: slice.color,
        focused: slice.focused,
      })),
    ).toEqual([
      { value: food.amount, color: food.color, focused: false },
      { value: rent.amount, color: rent.color, focused: false },
    ]);

    await fireEvent.press(view.getByLabelText('slice-0'));

    expect(pie().data.map((slice) => slice.focused)).toEqual([true, false]);
    expect(view.getByLabelText(selectedLabel(food))).toBeTruthy();
  });

  it('shows a tooltip with the category, rounded percent, and amount', async () => {
    const view = await render(<ExpenseCategoryPieChart items={[food]} />);
    const bubble = within(view.getByTestId('tooltip-0')).getByText(food.name).parent;

    expect(within(view.getByTestId('tooltip-0')).getByText(food.name)).toBeTruthy();
    expect(within(view.getByTestId('tooltip-0')).getByText(tooltipDetail(food))).toBeTruthy();
    expect(textByValueAndVariant(food.name, 'labelMedium')).toMatchObject({ numberOfLines: 1 });
    expect(
      StyleSheet.flatten(textByValueAndVariant(food.name, 'labelMedium').style as never),
    ).toEqual({
      color: theme.colors.inverseOnSurface,
    });
    expect(
      StyleSheet.flatten(textByValueAndVariant(tooltipDetail(food), 'bodySmall').style as never),
    ).toEqual({
      color: theme.colors.inverseOnSurface,
    });
    expect(StyleSheet.flatten(bubble?.props.style)).toEqual({
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.md,
      maxWidth: 180,
      backgroundColor: theme.colors.inverseSurface,
    });
  });

  it('lists at most six categories while still charting the rest', async () => {
    const items = Array.from({ length: 7 }, (_, index) => ({
      categoryId: `category-${index + 1}`,
      name: `Category ${index + 1}`,
      amount: index + 1,
      percent: index,
      color: `#00000${index}`,
    }));
    const view = await render(<ExpenseCategoryPieChart items={items} />);
    const names = legendButtons(view).map((button) => {
      const match = items.find((item) => within(button).queryByText(item.name));
      if (!match) {
        throw new Error('Legend button has no category name');
      }
      return match.name;
    });

    expect(names).toEqual(items.slice(0, 6).map((item) => item.name));
    expect(pie().data.map((slice) => slice.value)).toEqual(items.map((item) => item.amount));

    await fireEvent.press(view.getByLabelText('slice-6'));

    expect(pie().data.map((slice) => slice.focused)).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
      true,
    ]);
    expect(view.getByLabelText(selectedLabel(items[6]))).toBeTruthy();
    expect(
      legendButtons(view).every((button) => button.props.accessibilityState.selected === false),
    ).toBe(true);
  });

  describe('selection', () => {
    it('selects a legend category, switches, and clears it on a second press', async () => {
      const view = await render(<ExpenseCategoryPieChart items={[food, rent]} />);

      await fireEvent.press(legendButton(view, food.name));

      const center = view.getByLabelText(selectedLabel(food));
      expect(view.queryByLabelText(totalLabel([food, rent]))).toBeNull();
      expect(within(center).getByText(food.name)).toBeTruthy();
      expect(within(center).getByText(wholePercent(food.percent))).toBeTruthy();
      expect(within(center).getByText(formatCurrency(food.amount, 'MYR'))).toBeTruthy();
      expect(textByValueAndVariant(food.name, 'labelSmall')).toMatchObject({ numberOfLines: 1 });
      expect(
        StyleSheet.flatten(textByValueAndVariant(food.name, 'labelSmall').style as never),
      ).toEqual({
        textAlign: 'center',
        color: theme.colors.onSurfaceVariant,
      });
      expect(textByValueAndVariant(wholePercent(food.percent), 'titleMedium').style).toEqual({
        textAlign: 'center',
      });
      const amountLabel = formatCurrency(food.amount, 'MYR');
      const centerAmount = within(center).getByText(amountLabel);
      expect(centerAmount.props.numberOfLines).toBe(1);
      expect(StyleSheet.flatten(centerAmount.props.style)).toEqual({
        textAlign: 'center',
        color: theme.colors.onSurfaceVariant,
      });
      expect(
        mockTexts.some(
          (entry) =>
            textContent(entry.children) === amountLabel &&
            entry.variant === 'labelMedium' &&
            entry.numberOfLines === 1,
        ),
      ).toBe(true);
      expect(pie().data.map((slice) => slice.focused)).toEqual([true, false]);
      expect(legendButton(view, food.name).props.accessibilityState).toEqual({ selected: true });
      expect(StyleSheet.flatten(legendButton(view, food.name).props.style)).toEqual({
        ...legendRowStyle,
        backgroundColor: theme.colors.secondaryContainer,
        borderRadius: radii.md,
      });
      expect(legendButton(view, rent.name).props.accessibilityState).toEqual({ selected: false });

      await fireEvent.press(legendButton(view, rent.name));

      expect(view.getByLabelText(selectedLabel(rent))).toBeTruthy();
      expect(pie().data.map((slice) => slice.focused)).toEqual([false, true]);
      expect(legendButton(view, food.name).props.accessibilityState).toEqual({ selected: false });
      expect(legendButton(view, rent.name).props.accessibilityState).toEqual({ selected: true });

      await fireEvent.press(legendButton(view, rent.name));

      expect(view.getByLabelText(totalLabel([food, rent]))).toBeTruthy();
      expect(view.getByText('Total')).toBeTruthy();
      expect(pie().data.map((slice) => slice.focused)).toEqual([false, false]);
    });

    it('clears the selected slice from the center total', async () => {
      const view = await render(<ExpenseCategoryPieChart items={[food, rent]} />);

      await fireEvent.press(view.getByLabelText('slice-1'));
      expect(view.getByLabelText(selectedLabel(rent))).toBeTruthy();

      await fireEvent.press(view.getByLabelText(selectedLabel(rent)));

      expect(view.getByLabelText(totalLabel([food, rent]))).toBeTruthy();
      expect(pie().data.map((slice) => slice.focused)).toEqual([false, false]);
      expect(legendButton(view, rent.name).props.accessibilityState).toEqual({ selected: false });
    });

    it('returns to the total when the selected category is no longer listed', async () => {
      const view = await render(<ExpenseCategoryPieChart items={[food, rent]} />);

      await fireEvent.press(legendButton(view, food.name));
      await view.rerender(<ExpenseCategoryPieChart items={[rent]} />);

      expect(view.getByLabelText(totalLabel([rent]))).toBeTruthy();
      expect(view.getByText('Total')).toBeTruthy();
      expect(view.queryByText(food.name)).toBeNull();
      expect(pie().data).toHaveLength(1);
      expect(pie().data[0].focused).toBe(false);
      expect(legendButton(view, rent.name).props.accessibilityState).toEqual({ selected: false });
    });
  });
});
