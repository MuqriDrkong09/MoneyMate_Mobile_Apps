import type { ReactNode } from 'react';
import { render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import NotFoundScreen from '@routes/+not-found';

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Pressable, Text } = require('react-native');

  return {
    Link: ({ href, children }: { href: string; children: ReactNode }) =>
      React.createElement(
        Pressable,
        { accessibilityRole: 'link', testID: `link:${href}` },
        children,
      ),
    Stack: {
      Screen: ({ options }: { options?: { title?: string } }) =>
        React.createElement(Text, null, options?.title ?? ''),
    },
  };
});

describe('NotFoundScreen', () => {
  it('shows the missing-screen message and a link home', async () => {
    const view = await render(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 390, height: 844 },
          insets: { top: 0, left: 0, right: 0, bottom: 0 },
        }}
      >
        <PaperProvider>
          <NotFoundScreen />
        </PaperProvider>
      </SafeAreaProvider>,
    );

    expect(view.getByText('Oops!')).toBeTruthy();
    expect(view.getByText('This screen does not exist.')).toBeTruthy();
    expect(view.getByText('Go to home screen')).toBeTruthy();
    expect(view.getByTestId('link:/')).toBeTruthy();
  });
});
