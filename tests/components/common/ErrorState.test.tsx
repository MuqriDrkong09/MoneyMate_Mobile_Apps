import { type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { ErrorState } from '@/components/common/ErrorState';
import { spacing } from '@/theme';

interface TextProps {
  children?: ReactNode;
  variant?: string;
  style?: unknown;
}

interface ActionProps {
  label?: string;
  variant?: string;
  onPress?: () => void;
  style?: unknown;
}

const mockTexts: TextProps[] = [];
const mockActions: ActionProps[] = [];
const theme = {
  colors: {
    background: '#F8FAFC',
    error: '#B91C1C',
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

describe('ErrorState', () => {
  beforeEach(() => {
    mockTexts.length = 0;
    mockActions.length = 0;
  });

  it('shows the default title and the message', async () => {
    const view = await render(<ErrorState message="The transactions could not be loaded." />);
    const title = view.getByText('Something went wrong');

    expect(title).toBeTruthy();
    expect(view.getByText('The transactions could not be loaded.')).toBeTruthy();
    expect(textByValueAndVariant('Something went wrong', 'titleMedium')).toBeTruthy();
    expect(
      StyleSheet.flatten(
        textByValueAndVariant('Something went wrong', 'titleMedium').style as never,
      ),
    ).toEqual({ textAlign: 'center', color: theme.colors.error });
    expect(
      textByValueAndVariant('The transactions could not be loaded.', 'bodyMedium'),
    ).toBeTruthy();
    expect(
      StyleSheet.flatten(
        textByValueAndVariant('The transactions could not be loaded.', 'bodyMedium').style as never,
      ),
    ).toEqual({
      marginTop: spacing.sm,
      textAlign: 'center',
      color: theme.colors.onSurfaceVariant,
    });
    expect(StyleSheet.flatten(title.parent?.props.style)).toEqual({
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: spacing.xxl,
      backgroundColor: theme.colors.background,
    });
    expect(view.queryByRole('button')).toBeNull();
    expect(mockActions).toHaveLength(0);
  });

  it('uses a custom title', async () => {
    const view = await render(
      <ErrorState title="Unable to save" message="Check your connection." />,
    );

    expect(view.getByText('Unable to save')).toBeTruthy();
    expect(textByValueAndVariant('Unable to save', 'titleMedium')).toBeTruthy();
    expect(view.queryByText('Something went wrong')).toBeNull();
  });

  it('shows a primary retry action and calls it when pressed', async () => {
    const onRetry = jest.fn();
    const view = await render(
      <ErrorState message="The transactions could not be loaded." onRetry={onRetry} />,
    );

    expect(view.getByText('Try again')).toBeTruthy();
    expect(mockActions.at(-1)).toMatchObject({
      label: 'Try again',
      variant: 'primary',
      onPress: onRetry,
    });
    expect(StyleSheet.flatten(mockActions.at(-1)?.style as never)).toEqual({
      marginTop: spacing.xl,
    });

    await fireEvent.press(view.getByRole('button'));

    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('uses a custom retry label', async () => {
    const onRetry = jest.fn();
    const view = await render(
      <ErrorState message="Check your connection." onRetry={onRetry} retryLabel="Reload" />,
    );

    expect(view.getByText('Reload')).toBeTruthy();
    expect(view.queryByText('Try again')).toBeNull();
    expect(mockActions.at(-1)).toMatchObject({ label: 'Reload', onPress: onRetry });
  });

  it('hides the retry action when no handler is given', async () => {
    const view = await render(<ErrorState message="Check your connection." retryLabel="Reload" />);

    expect(view.queryByText('Reload')).toBeNull();
    expect(view.queryByRole('button')).toBeNull();
    expect(mockActions).toHaveLength(0);
  });
});
