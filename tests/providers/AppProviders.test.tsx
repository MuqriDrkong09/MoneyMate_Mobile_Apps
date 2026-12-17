import { type ReactNode } from 'react';
import { Text } from 'react-native';
import { act, render } from '@testing-library/react-native';

import { createAppQueryClient } from '@/config/queryClient';
import {
  deliverMyNotifications,
  registerPushToken,
} from '@/features/notifications/services/notificationService';
import { flushPendingMutations, refreshSyncStatus } from '@/features/offline/syncEngine';
import { profileQueryKeys } from '@/features/profile/services/profileService';
import { AppProviders } from '@/providers/AppProviders';
import { darkTheme, lightTheme } from '@/theme';

const mockColorScheme: { current: 'light' | 'dark' | null } = { current: 'light' };
const mockQueryClient = { removeQueries: jest.fn() };
const mockDeepLink = jest.fn();
const mockAuth = {
  initialize: jest.fn(),
  user: null as { id: string } | null,
};
const mockNetInfo = {
  listener: null as ((state: { isConnected: boolean | null }) => void) | null,
  unsubscribe: jest.fn(),
};
const mockPaperTheme: { current: unknown } = { current: null };

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockColorScheme.current,
}));

jest.mock('@/config/queryClient', () => ({
  createAppQueryClient: jest.fn(() => mockQueryClient),
}));

jest.mock('@/features/auth', () => ({
  useAuthStore: (selector: (state: typeof mockAuth) => unknown) => selector(mockAuth),
  useAuthDeepLink: () => {
    mockDeepLink();
  },
}));

jest.mock('@/features/notifications/services/notificationService', () => ({
  deliverMyNotifications: jest.fn(() => Promise.resolve()),
  registerPushToken: jest.fn(() => Promise.resolve()),
}));

jest.mock('@/features/offline/syncEngine', () => ({
  flushPendingMutations: jest.fn(() => Promise.resolve()),
  refreshSyncStatus: jest.fn(() => Promise.resolve()),
}));

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    addEventListener: (listener: (state: { isConnected: boolean | null }) => void) => {
      mockNetInfo.listener = listener;
      return mockNetInfo.unsubscribe;
    },
  },
}));

jest.mock('react-native-gesture-handler', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  return {
    GestureHandlerRootView: ({ children, style }: { children?: ReactNode; style?: unknown }) =>
      React.createElement(View, { testID: 'gesture-root', style }, children),
  };
});

jest.mock('react-native-paper', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  return {
    ...jest.requireActual('react-native-paper'),
    PaperProvider: ({ children, theme }: { children?: ReactNode; theme?: unknown }) => {
      mockPaperTheme.current = theme;
      return React.createElement(View, null, children);
    },
  };
});

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: ({ children }: { children?: ReactNode }) => children,
}));

jest.mock('@tanstack/react-query', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');

  return {
    QueryClientProvider: ({ children }: { children?: ReactNode }) =>
      React.createElement(React.Fragment, null, children),
  };
});

async function settle() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('AppProviders', () => {
  beforeEach(() => {
    mockColorScheme.current = 'light';
    mockAuth.user = null;
    mockAuth.initialize.mockClear();
    mockDeepLink.mockClear();
    mockQueryClient.removeQueries.mockClear();
    mockNetInfo.listener = null;
    mockNetInfo.unsubscribe.mockClear();
    mockPaperTheme.current = null;
    jest.mocked(createAppQueryClient).mockClear();
    jest.mocked(flushPendingMutations).mockClear();
    jest.mocked(refreshSyncStatus).mockClear();
    jest.mocked(deliverMyNotifications).mockReset().mockResolvedValue(undefined);
    jest.mocked(registerPushToken).mockClear();
  });

  it('renders children in the light theme and clears signed-out finance queries', async () => {
    const view = await render(
      <AppProviders>
        <Text>Home</Text>
      </AppProviders>,
    );

    expect(view.getByText('Home')).toBeTruthy();
    expect(view.getByTestId('gesture-root').props.style).toEqual({ flex: 1 });
    expect(mockPaperTheme.current).toBe(lightTheme);
    expect(createAppQueryClient).toHaveBeenCalledTimes(1);
    expect(mockAuth.initialize).toHaveBeenCalledTimes(1);
    expect(mockDeepLink).toHaveBeenCalled();
    expect(mockQueryClient.removeQueries.mock.calls).toEqual([
      [{ queryKey: profileQueryKeys.all }],
      [{ queryKey: ['transactions'] }],
      [{ queryKey: ['budgets'] }],
      [{ queryKey: ['dashboard'] }],
      [{ queryKey: ['analytics'] }],
      [{ queryKey: ['categories'] }],
    ]);
    expect(flushPendingMutations).not.toHaveBeenCalled();
    expect(mockNetInfo.listener).toBeNull();
  });

  it('uses the dark theme when the device color scheme is dark', async () => {
    mockColorScheme.current = 'dark';
    await render(
      <AppProviders>
        <Text>Home</Text>
      </AppProviders>,
    );

    expect(mockPaperTheme.current).toBe(darkTheme);
  });

  it('keeps the light theme when the color scheme is unknown', async () => {
    mockColorScheme.current = null;
    await render(
      <AppProviders>
        <Text>Home</Text>
      </AppProviders>,
    );

    expect(mockPaperTheme.current).toBe(lightTheme);
  });

  it('keeps one query client across renders', async () => {
    const view = await render(
      <AppProviders>
        <Text>Home</Text>
      </AppProviders>,
    );

    await view.rerender(
      <AppProviders>
        <Text>Home</Text>
      </AppProviders>,
    );

    expect(createAppQueryClient).toHaveBeenCalledTimes(1);
  });

  it('does not clear finance queries for a signed-in user', async () => {
    mockAuth.user = { id: 'user-1' };
    await render(
      <AppProviders>
        <Text>Home</Text>
      </AppProviders>,
    );

    expect(mockQueryClient.removeQueries).not.toHaveBeenCalled();
  });

  it('syncs pending changes when the user is online and refreshes status when offline', async () => {
    mockAuth.user = { id: 'user-1' };
    const view = await render(
      <AppProviders>
        <Text>Home</Text>
      </AppProviders>,
    );
    await settle();

    expect(flushPendingMutations).toHaveBeenCalledWith('user-1');
    expect(deliverMyNotifications).toHaveBeenCalledTimes(1);
    expect(registerPushToken).toHaveBeenCalledWith('user-1');

    jest.mocked(flushPendingMutations).mockClear();
    jest.mocked(refreshSyncStatus).mockClear();
    mockNetInfo.listener?.({ isConnected: false });

    expect(refreshSyncStatus).toHaveBeenCalledWith('user-1');
    expect(flushPendingMutations).not.toHaveBeenCalled();

    mockNetInfo.listener?.({ isConnected: true });
    mockNetInfo.listener?.({ isConnected: null });

    expect(flushPendingMutations).toHaveBeenCalledTimes(2);

    await view.unmount();

    expect(mockNetInfo.unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('reports a notification delivery failure and still registers the push token', async () => {
    const failure = new Error('push failed');
    jest.mocked(deliverMyNotifications).mockRejectedValueOnce(failure);
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockAuth.user = { id: 'user-1' };

    await render(
      <AppProviders>
        <Text>Home</Text>
      </AppProviders>,
    );
    await settle();

    expect(warn).toHaveBeenCalledWith('Unable to deliver notifications.', failure);
    expect(registerPushToken).toHaveBeenCalledWith('user-1');
    warn.mockRestore();
  });
});
