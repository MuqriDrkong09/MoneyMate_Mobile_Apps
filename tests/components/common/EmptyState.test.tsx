import { type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { EmptyState } from '@/components/common/EmptyState';
import { iconSizes, radii, spacing, uiIcons } from '@/theme';

interface TextProps {
  children?: ReactNode;
  variant?: string;
  style?: unknown;
}

interface IconProps {
  name?: string;
  size?: number;
  color?: string;
}

interface ActionProps {
  label?: string;
  variant?: string;
  onPress?: () => void;
  style?: unknown;
}

const mockTexts: TextProps[] = [];
const mockIcons: IconProps[] = [];
const mockActions: ActionProps[] = [];
const theme = {
  colors: {
    secondaryContainer: '#CCFBF1',
    onSecondaryContainer: '#134E4A',
    onSurfaceVariant: '#64748B',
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
  const { View } = require('react-native');

  return {
    MaterialCommunityIcons: (props: IconProps) => {
      mockIcons.push(props);
      return React.createElement(View, { testID: 'empty-icon' });
    },
  };
});

jest.mock('@/components/buttons', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');

  return {
    AppButton: (props: ActionProps) => {
      mockActions.push(props);
      return React.createElement(
        Pressable,
        { onPress: props.onPress, accessibilityRole: 'button' },
        React.createElement(Text, null, props.label),
      );
    },
  };
});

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

function icon(): IconProps {
  const rendered = mockIcons.at(-1);
  if (!rendered) {
    throw new Error('EmptyState did not render an icon');
  }
  return rendered;
}

describe('EmptyState', () => {
  beforeEach(() => {
    mockTexts.length = 0;
    mockIcons.length = 0;
    mockActions.length = 0;
  });

  it('shows the title and the default empty icon', async () => {
    const view = await render(<EmptyState title="No transactions yet" />);
    const iconNode = view.getByTestId('empty-icon');

    expect(view.getByText('No transactions yet')).toBeTruthy();
    expect(textByValueAndVariant('No transactions yet', 'titleMedium')).toBeTruthy();
    expect(
      StyleSheet.flatten(
        textByValueAndVariant('No transactions yet', 'titleMedium').style as never,
      ),
    ).toEqual({ textAlign: 'center' });
    expect(icon()).toEqual({
      name: uiIcons.empty,
      size: iconSizes.xxl,
      color: theme.colors.onSecondaryContainer,
    });
    expect(StyleSheet.flatten(iconNode.parent?.props.style)).toEqual({
      width: 80,
      height: 80,
      borderRadius: radii.full,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xl,
      backgroundColor: theme.colors.secondaryContainer,
    });
    expect(StyleSheet.flatten(iconNode.parent?.parent?.props.style)).toEqual({
      flexGrow: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xxl,
      paddingVertical: spacing.xxxl,
    });
    expect(view.queryByRole('button')).toBeNull();
    expect(mockTexts.filter((entry) => entry.variant === 'bodyMedium')).toHaveLength(0);
  });

  it('uses a custom icon', async () => {
    await render(<EmptyState title="No transactions yet" icon={uiIcons.add} />);

    expect(icon().name).toBe(uiIcons.add);
  });

  it('shows a centered description', async () => {
    const view = await render(
      <EmptyState title="No transactions yet" description="Add your first transaction." />,
    );

    expect(view.getByText('Add your first transaction.')).toBeTruthy();
    expect(textByValueAndVariant('Add your first transaction.', 'bodyMedium')).toBeTruthy();
    expect(
      StyleSheet.flatten(
        textByValueAndVariant('Add your first transaction.', 'bodyMedium').style as never,
      ),
    ).toEqual({
      marginTop: spacing.sm,
      textAlign: 'center',
      color: theme.colors.onSurfaceVariant,
    });
  });

  it.each([
    ['no description is given', {}],
    ['the description is empty', { description: '' }],
  ])('hides the description when %s', async (_name, props) => {
    const view = await render(<EmptyState title="No transactions yet" {...props} />);

    expect(view.queryByText('Add your first transaction.')).toBeNull();
    expect(mockTexts.filter((entry) => entry.variant === 'bodyMedium')).toHaveLength(0);
  });

  it('shows a primary action and calls it when pressed', async () => {
    const onActionPress = jest.fn();
    const view = await render(
      <EmptyState
        title="No transactions yet"
        actionLabel="Add transaction"
        onActionPress={onActionPress}
      />,
    );

    expect(mockActions.at(-1)).toMatchObject({
      label: 'Add transaction',
      variant: 'primary',
      onPress: onActionPress,
    });
    expect(StyleSheet.flatten(mockActions.at(-1)?.style as never)).toEqual({
      marginTop: spacing.xl,
    });

    await fireEvent.press(view.getByRole('button'));

    expect(onActionPress).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no action is given', {}],
    ['only a label is given', { actionLabel: 'Add transaction' }],
    ['only a press handler is given', { onActionPress: jest.fn() }],
    ['the label is empty', { actionLabel: '', onActionPress: jest.fn() }],
  ])('hides the action when %s', async (_name, props) => {
    const view = await render(<EmptyState title="No transactions yet" {...props} />);

    expect(view.queryByRole('button')).toBeNull();
    expect(mockActions).toHaveLength(0);
  });
});
