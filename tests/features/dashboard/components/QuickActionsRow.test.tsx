import type { ReactNode } from 'react';
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { QuickActionsRow, type QuickAction } from '@/features/dashboard/components/QuickActionsRow';
import { iconSizes, lightTheme, radii, spacing } from '@/theme';

const mockPressStyles: { idle: unknown; pressed: unknown }[] = [];

jest.mock('react-native/Libraries/Components/Pressable/Pressable', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  function MockPressable({
    children,
    style,
    onPress,
    accessibilityLabel,
    accessibilityRole,
  }: {
    children?: ReactNode;
    style?: (value: { pressed: boolean }) => unknown;
    onPress?: () => void;
    accessibilityLabel?: string;
    accessibilityRole?: string;
  }) {
    const idle = typeof style === 'function' ? style({ pressed: false }) : style;
    const pressedStyle = typeof style === 'function' ? style({ pressed: true }) : style;
    mockPressStyles.push({ idle, pressed: pressedStyle });
    return React.createElement(
      View,
      { accessibilityLabel, accessibilityRole, onPress, style: idle },
      children,
    );
  }

  return { __esModule: true, default: MockPressable };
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
    }) => React.createElement(Text, { testID: `icon-${name}` }, `${name}|${color}|${size}`),
  };
});

function flatten(style: unknown) {
  return StyleSheet.flatten(style as StyleProp<ViewStyle>);
}

function findRow(node: unknown): { props: { style?: unknown } } | null {
  if (!node || typeof node !== 'object') {
    return null;
  }
  const current = node as { props?: { style?: unknown }; children?: unknown };
  const style = flatten(current.props?.style);
  if (style?.flexDirection === 'row' && style.gap === spacing.sm) {
    return current as { props: { style?: unknown } };
  }
  const children = Array.isArray(current.children)
    ? current.children
    : current.children
      ? [current.children]
      : [];
  for (const child of children) {
    const found = findRow(child);
    if (found) {
      return found;
    }
  }
  return null;
}

function action(overrides: Partial<QuickAction> = {}): QuickAction {
  return {
    id: 'add-income',
    label: 'Add income',
    icon: 'arrow-down-left',
    onPress: jest.fn(),
    ...overrides,
  };
}

async function renderRow(actions: QuickAction[]) {
  return render(
    <PaperProvider theme={lightTheme}>
      <QuickActionsRow actions={actions} />
    </PaperProvider>,
  );
}

describe('QuickActionsRow', () => {
  beforeEach(() => {
    mockPressStyles.length = 0;
  });

  it('renders an empty row', async () => {
    const view = await renderRow([]);
    const row = findRow(view.toJSON());

    expect(view.queryByLabelText('Add income')).toBeNull();
    expect(mockPressStyles).toEqual([]);
    expect(flatten(row?.props.style)).toEqual({
      flexDirection: 'row',
      gap: spacing.sm,
    });
  });

  it('lays out each action and calls its press handler', async () => {
    const addIncome = action();
    const addExpense = action({
      id: 'add-expense',
      label: 'Add expense',
      icon: 'arrow-up-right',
    });
    const view = await renderRow([addIncome, addExpense]);

    const income = view.getByLabelText('Add income');
    const expense = view.getByLabelText('Add expense');
    const icon = view.getByTestId('icon-arrow-down-left');

    expect(income.props.accessibilityRole).toBe('button');
    expect(view.getByText('Add income')).toBeTruthy();
    expect(view.getByText('Add income').props.numberOfLines).toBe(2);
    expect(flatten(view.getByText('Add income').props.style)).toEqual(
      expect.objectContaining({ textAlign: 'center' }),
    );
    expect(icon.props.children).toBe(
      `arrow-down-left|${lightTheme.colors.onSecondaryContainer}|${iconSizes.lg}`,
    );
    expect(flatten(icon.parent?.props.style)).toEqual({
      width: 44,
      height: 44,
      borderRadius: radii.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: lightTheme.colors.secondaryContainer,
    });
    expect(flatten(income.parent?.props.style)).toEqual({
      flexDirection: 'row',
      gap: spacing.sm,
    });
    expect(flatten(mockPressStyles[0]?.idle)).toEqual(
      expect.objectContaining({
        flex: 1,
        alignItems: 'center',
        gap: spacing.sm,
        paddingVertical: spacing.md,
        paddingHorizontal: spacing.xs,
        borderRadius: radii.lg,
        backgroundColor: lightTheme.colors.elevation.level1,
        opacity: 1,
      }),
    );
    expect(flatten(mockPressStyles[0]?.pressed)).toEqual(
      expect.objectContaining({ opacity: 0.85 }),
    );
    expect(flatten(mockPressStyles[1]?.pressed)).toEqual(
      expect.objectContaining({ opacity: 0.85 }),
    );

    await fireEvent.press(income);
    expect(addIncome.onPress).toHaveBeenCalledTimes(1);
    expect(addExpense.onPress).not.toHaveBeenCalled();

    await fireEvent.press(expense);
    expect(addExpense.onPress).toHaveBeenCalledTimes(1);
  });
});
