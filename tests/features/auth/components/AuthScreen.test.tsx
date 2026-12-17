import type { ReactNode } from 'react';
import { Platform, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { render } from '@testing-library/react-native';

import { AuthScreen } from '@/features/auth/components/AuthScreen';
import { spacing } from '@/theme';

const mockTheme = {
  colors: {
    background: '#F8FAFC',
  },
};

const mockScreen: { current: { scrollable?: boolean; contentStyle?: unknown } | null } = {
  current: null,
};

const mockKeyboard: { current: { behavior?: string; style?: unknown } | null } = {
  current: null,
};

jest.mock('react-native/Libraries/Components/Keyboard/KeyboardAvoidingView', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');

  function MockKeyboardAvoidingView({
    children,
    behavior,
    style,
  }: {
    children?: ReactNode;
    behavior?: string;
    style?: unknown;
  }) {
    mockKeyboard.current = { behavior, style };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { View } = require('react-native');
    return React.createElement(View, { style, testID: 'keyboard-avoiding' }, children);
  }

  return { __esModule: true, default: MockKeyboardAvoidingView };
});

jest.mock('react-native-paper', () => ({
  ...jest.requireActual('react-native-paper'),
  useTheme: () => mockTheme,
}));

jest.mock('react-native-safe-area-context', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  return {
    SafeAreaView: ({ children, style }: { children?: ReactNode; style?: unknown }) =>
      React.createElement(View, { style, testID: 'safe-area' }, children),
  };
});

jest.mock('@/components/common', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  return {
    Screen: ({
      children,
      scrollable,
      contentStyle,
    }: {
      children?: ReactNode;
      scrollable?: boolean;
      contentStyle?: unknown;
    }) => {
      mockScreen.current = { scrollable, contentStyle };
      return React.createElement(View, { testID: 'auth-screen-content' }, children);
    },
  };
});

const originalOs = Platform.OS;

function flatten(style: unknown) {
  return StyleSheet.flatten(style as StyleProp<ViewStyle>);
}

describe('AuthScreen', () => {
  beforeEach(() => {
    mockScreen.current = null;
    mockKeyboard.current = null;
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOs });
  });

  it('centers its content on a padded, scrollable screen', async () => {
    const view = await render(
      <AuthScreen>
        <Text>Sign in</Text>
      </AuthScreen>,
    );
    expect(view.getByText('Sign in')).toBeTruthy();
    expect(flatten(view.getByTestId('safe-area').props.style)).toEqual(
      expect.objectContaining({ flex: 1, backgroundColor: '#F8FAFC' }),
    );
    expect(flatten(mockKeyboard.current?.style)).toEqual(expect.objectContaining({ flex: 1 }));
    expect(mockKeyboard.current?.behavior).toBe('padding');
    expect(mockScreen.current?.scrollable).toBe(true);
    expect(flatten(mockScreen.current?.contentStyle)).toEqual({
      flexGrow: 1,
      justifyContent: 'center',
      paddingBottom: spacing.massive,
    });
  });

  it('does not add keyboard padding outside iOS', async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'android' });
    const view = await render(
      <AuthScreen>
        <Text>Create account</Text>
      </AuthScreen>,
    );

    expect(mockKeyboard.current?.behavior).toBeUndefined();
    expect(view.getByText('Create account')).toBeTruthy();
  });
});
