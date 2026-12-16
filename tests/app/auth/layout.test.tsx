import type { ReactNode } from 'react';
import { render } from '@testing-library/react-native';

import AuthLayout from '@routes/(auth)/_layout';

declare const __dirname: string;

interface RecordedStack {
  screenOptions?: Record<string, unknown>;
}

const mockStackProps: RecordedStack[] = [];
const mockScreenNames: string[] = [];

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, View } = require('react-native');

  function Stack({
    children,
    screenOptions,
  }: {
    children: ReactNode;
    screenOptions?: Record<string, unknown>;
  }) {
    mockStackProps.push({ screenOptions });
    return React.createElement(View, null, children);
  }
  function StackScreen({ name }: { name: string }) {
    mockScreenNames.push(name);
    return React.createElement(Text, null, name);
  }
  Stack.Screen = StackScreen;

  return { Stack };
});

describe('AuthLayout', () => {
  beforeEach(() => {
    mockStackProps.length = 0;
    mockScreenNames.length = 0;
  });

  it('renders a headerless stack with a fade animation', async () => {
    await render(<AuthLayout />);

    expect(mockStackProps.at(-1)?.screenOptions).toEqual({
      headerShown: false,
      animation: 'fade',
    });
  });

  it('registers every auth screen in order', async () => {
    const view = await render(<AuthLayout />);

    expect(mockScreenNames).toEqual(['sign-in', 'sign-up', 'forgot-password', 'reset-password']);
    expect(view.getByText('sign-in')).toBeTruthy();
    expect(view.getByText('sign-up')).toBeTruthy();
    expect(view.getByText('forgot-password')).toBeTruthy();
    expect(view.getByText('reset-password')).toBeTruthy();
  });

  it('only registers screens that exist as route files', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as { existsSync: (path: string) => boolean };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path') as { resolve: (...parts: string[]) => string };
    const authDir = path.resolve(__dirname, '../../../app/(auth)');

    for (const name of ['sign-in', 'sign-up', 'forgot-password', 'reset-password']) {
      expect(fs.existsSync(path.resolve(authDir, `${name}.tsx`))).toBe(true);
    }
  });
});
