import type { ReactNode } from 'react';
import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

const mockTheme = {
  colors: {
    onSurfaceVariant: '#64748B',
  },
};

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  const actual = jest.requireActual('react-native-paper');

  return {
    ...actual,
    useTheme: () => mockTheme,
    Text: ({
      children,
      style,
      variant,
    }: {
      children?: ReactNode;
      style?: unknown;
      variant?: string;
    }) => React.createElement(Text, { style, accessibilityLabel: variant }, children),
  };
});

import { AuthHeader } from '@/features/auth/components/AuthHeader';
import { spacing } from '@/theme';

describe('AuthHeader', () => {
  it('shows the title and a themed subtitle', async () => {
    const view = await render(<AuthHeader title="Welcome back" subtitle="Sign in to MoneyMate" />);
    const title = view.getByText('Welcome back');
    const subtitle = view.getByText('Sign in to MoneyMate');

    expect(title.props.accessibilityLabel).toBe('headlineMedium');
    expect(StyleSheet.flatten(title.props.style)).toEqual(
      expect.objectContaining({ fontWeight: '700' }),
    );
    expect(subtitle.props.accessibilityLabel).toBe('bodyLarge');
    expect(StyleSheet.flatten(subtitle.props.style)).toEqual(
      expect.objectContaining({
        color: '#64748B',
        marginTop: spacing.sm,
        marginBottom: spacing.xxxl,
      }),
    );
  });

  it.each([undefined, ''])('hides the subtitle when it is empty (%s)', async (subtitle) => {
    const view = await render(<AuthHeader title="Create account" subtitle={subtitle} />);

    expect(view.getByText('Create account')).toBeTruthy();
    expect(view.queryByLabelText('bodyLarge')).toBeNull();
  });

  it('shows a subtitle that is only whitespace', async () => {
    const view = await render(<AuthHeader title="Reset password" subtitle=" " />);

    expect(view.getByLabelText('bodyLarge')).toBeTruthy();
    expect(view.getByText(' ')).toBeTruthy();
  });
});
