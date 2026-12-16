import type { ReactNode } from 'react';
import { render } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import * as ExpoRouter from 'expo-router';
import * as ReactNative from 'react-native';

type RecordedScreen = { name: string; options?: Record<string, unknown> };

jest.mock('react-native-gesture-handler', () => ({}));
jest.mock('react-native-reanimated', () => ({}));

jest.mock('expo-font', () => ({
  useFonts: jest.fn(),
}));

jest.mock('expo-splash-screen', () => ({
  preventAutoHideAsync: jest.fn(async () => undefined),
  hideAsync: jest.fn(async () => undefined),
}));

jest.mock('expo-status-bar', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    StatusBar: ({ style }: { style: string }) =>
      React.createElement(Text, { testID: 'status-bar' }, style),
  };
});

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  const recordedScreens: RecordedScreen[] = [];
  function Stack({ children }: { children: ReactNode }) {
    return children;
  }
  function StackScreen({ name, options }: RecordedScreen) {
    recordedScreens.push({ name, options });
    return React.createElement(Text, null, name);
  }
  Stack.Screen = StackScreen;
  return {
    ErrorBoundary: function MockErrorBoundary() {
      return null;
    },
    Stack,
    recordedScreens,
  };
});

jest.mock('@/providers', () => ({
  AppProviders: ({ children }: { children: ReactNode }) => children,
}));

jest.mock('@/hooks/useColorScheme', () => ({
  useColorScheme: jest.fn(),
}));

import { useColorScheme } from '@/hooks/useColorScheme';

import RootLayout, { ErrorBoundary, unstable_settings } from '@routes/_layout';

const useFontsMock = jest.mocked(useFonts);
const useColorSchemeMock = jest.mocked(useColorScheme);
const systemColorSchemeMock = jest.spyOn(ReactNative, 'useColorScheme');
const recordedScreens = (ExpoRouter as typeof ExpoRouter & { recordedScreens: RecordedScreen[] })
  .recordedScreens;

describe('RootLayout', () => {
  beforeEach(() => {
    recordedScreens.length = 0;
    jest.mocked(SplashScreen.hideAsync).mockClear();
    useFontsMock.mockReset();
    useColorSchemeMock.mockReset();
    systemColorSchemeMock.mockReturnValue('light');
  });

  it('keeps the splash screen up until the font has loaded', async () => {
    useFontsMock.mockReturnValue([false, null]);

    const view = await render(<RootLayout />);

    expect(SplashScreen.preventAutoHideAsync).toHaveBeenCalled();
    expect(view.toJSON()).toBeNull();
    expect(SplashScreen.hideAsync).not.toHaveBeenCalled();
    expect(unstable_settings).toEqual({ anchor: 'index' });
    expect(ErrorBoundary).toBe(ExpoRouter.ErrorBoundary);
  });

  it('hides the splash screen and registers every route once the font loads', async () => {
    useFontsMock.mockReturnValue([true, null]);
    useColorSchemeMock.mockReturnValue('light');

    const view = await render(<RootLayout />);

    expect(SplashScreen.hideAsync).toHaveBeenCalledTimes(1);
    expect(useFontsMock).toHaveBeenCalledWith(
      expect.objectContaining({ SpaceMono: expect.anything() }),
    );
    expect(view.getByTestId('status-bar')).toHaveTextContent('dark');
    expect(recordedScreens.map((screen) => screen.name)).toEqual([
      'index',
      '(auth)',
      '(tabs)',
      'transaction',
      'budget',
      'recurring',
      'modal',
    ]);
    expect(recordedScreens.find((screen) => screen.name === 'modal')?.options).toEqual({
      presentation: 'modal',
      title: 'About MoneyMate',
    });
    expect(
      recordedScreens
        .filter((screen) => screen.name !== 'modal')
        .every((screen) => screen.options?.headerShown === false),
    ).toBe(true);
  });

  it('uses a light status bar when the app theme is dark', async () => {
    useFontsMock.mockReturnValue([true, null]);
    useColorSchemeMock.mockReturnValue('dark');

    const view = await render(<RootLayout />);

    expect(view.getByTestId('status-bar')).toHaveTextContent('light');
  });

  it('follows the system theme when the app theme is unset', async () => {
    useFontsMock.mockReturnValue([true, null]);
    useColorSchemeMock.mockReturnValue(null as unknown as 'light');
    systemColorSchemeMock.mockReturnValue('dark');

    const view = await render(<RootLayout />);

    expect(view.getByTestId('status-bar')).toHaveTextContent('light');
  });

  it('throws when the font fails to load', async () => {
    useFontsMock.mockReturnValue([false, new Error('Missing font')]);

    await expect(render(<RootLayout />)).rejects.toThrow('Missing font');
  });
});
