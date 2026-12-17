import type { ReactNode } from 'react';
import { render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

const mockLinks: { href: unknown }[] = [];

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');

  return {
    Link: ({ href, children }: { href: unknown; children?: ReactNode }) => {
      mockLinks.push({ href });
      return React.createElement(React.Fragment, null, children);
    },
  };
});

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');
  const actual = jest.requireActual('react-native-paper');

  return {
    ...actual,
    Text: ({ children, variant }: { children?: ReactNode; variant?: string }) =>
      React.createElement(Text, { accessibilityLabel: variant }, children),
    Button: ({
      children,
      accessibilityLabel,
      mode,
      compact,
    }: {
      children?: ReactNode;
      accessibilityLabel?: string;
      mode?: string;
      compact?: boolean;
    }) =>
      React.createElement(
        Pressable,
        {
          accessibilityLabel,
          accessibilityRole: 'button',
          accessibilityState: { expanded: compact },
          testID: mode,
        },
        React.createElement(Text, null, children),
      ),
  };
});

import { AuthFooterLink } from '@/features/auth/components/AuthFooterLink';
import { spacing } from '@/theme';

describe('AuthFooterLink', () => {
  beforeEach(() => {
    mockLinks.length = 0;
  });

  it('links the label and uses it as the accessible name', async () => {
    const view = await render(
      <AuthFooterLink prompt="New here?" label="Create account" href="/(auth)/sign-up" />,
    );
    const prompt = view.getByText('New here?');
    const footerStyle = StyleSheet.flatten(prompt.parent?.props.style);

    expect(prompt.props.accessibilityLabel).toBe('bodyMedium');
    expect(view.getByRole('button', { name: 'Create account' })).toBeTruthy();
    expect(view.getByTestId('text').props.accessibilityState.expanded).toBe(true);
    expect(mockLinks).toEqual([{ href: '/(auth)/sign-up' }]);
    expect(footerStyle).toEqual(
      expect.objectContaining({
        marginTop: spacing.lg,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.xs,
        flexWrap: 'wrap',
      }),
    );
  });

  it('uses a custom accessible name when one is provided', async () => {
    const view = await render(
      <AuthFooterLink
        prompt="Already registered?"
        label="Sign in"
        href="/(auth)/sign-in"
        accessibilityLabel="Go to sign in"
      />,
    );

    expect(view.getByRole('button', { name: 'Go to sign in' })).toBeTruthy();
    expect(view.getByText('Sign in')).toBeTruthy();
    expect(mockLinks).toEqual([{ href: '/(auth)/sign-in' }]);
  });
});
