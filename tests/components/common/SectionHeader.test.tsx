import { type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { SectionHeader } from '@/components/common/SectionHeader';
import { spacing } from '@/theme';

interface TextProps {
  children?: ReactNode;
  variant?: string;
  style?: unknown;
}

interface ActionProps {
  label?: string;
  variant?: string;
  size?: string;
  onPress?: () => void;
}

const mockTexts: TextProps[] = [];
const mockActions: ActionProps[] = [];

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');

  return {
    ...jest.requireActual('react-native-paper'),
    Text: ({ children, variant, style }: TextProps) => {
      mockTexts.push({ children, variant, style });
      return React.createElement(Text, { style }, children);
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

describe('SectionHeader', () => {
  beforeEach(() => {
    mockTexts.length = 0;
    mockActions.length = 0;
  });

  it('shows the title in a spaced row', async () => {
    const view = await render(<SectionHeader title="Recent activity" />);
    const title = view.getByText('Recent activity');

    expect(title).toBeTruthy();
    expect(textByValueAndVariant('Recent activity', 'titleMedium')).toBeTruthy();
    expect(
      StyleSheet.flatten(textByValueAndVariant('Recent activity', 'titleMedium').style as never),
    ).toEqual({ flex: 1 });
    expect(StyleSheet.flatten(title.parent?.props.style)).toEqual({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: spacing.md,
      gap: spacing.sm,
    });
    expect(view.queryByRole('button')).toBeNull();
    expect(mockActions).toHaveLength(0);
  });

  it('shows a small text action and calls it when pressed', async () => {
    const onActionPress = jest.fn();
    const view = await render(
      <SectionHeader title="Budgets" actionLabel="See all" onActionPress={onActionPress} />,
    );

    expect(view.getByText('See all')).toBeTruthy();
    expect(mockActions.at(-1)).toEqual({
      label: 'See all',
      variant: 'text',
      size: 'sm',
      onPress: onActionPress,
    });

    await fireEvent.press(view.getByRole('button'));

    expect(onActionPress).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['no action is given', {}],
    ['only a label is given', { actionLabel: 'See all' }],
    ['only a press handler is given', { onActionPress: jest.fn() }],
    ['the label is empty', { actionLabel: '', onActionPress: jest.fn() }],
  ])('hides the action when %s', async (_name, props) => {
    const view = await render(<SectionHeader title="Budgets" {...props} />);

    expect(view.queryByRole('button')).toBeNull();
    expect(mockActions).toHaveLength(0);
    expect(view.getByText('Budgets')).toBeTruthy();
  });
});
