import type { ReactNode } from 'react';
import { render, within } from '@testing-library/react-native';

import TabLayout from '@routes/(tabs)/_layout';
import { navigationColors } from '@/constants/navigationColors';
import { iconSizes, navIcons } from '@/theme';

declare const __dirname: string;

type IconRenderer = (props: { color: string; focused: boolean }) => ReactNode;

interface RecordedScreen {
  name: string;
  options: { title: string; tabBarIcon: IconRenderer };
}

interface RecordedTabs {
  screenOptions: Record<string, unknown>;
}

const mockTabs: RecordedTabs[] = [];
const mockScreens: RecordedScreen[] = [];
const mockTheme = {
  colors: { surface: '#FFFFFF', onSurface: '#111111' },
};
let mockScheme: 'light' | 'dark' = 'light';

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');

  function Tabs({
    children,
    screenOptions,
  }: {
    children: ReactNode;
    screenOptions: Record<string, unknown>;
  }) {
    mockTabs.push({ screenOptions });
    return React.createElement(View, { testID: 'tabs' }, children);
  }
  function TabsScreen(props: RecordedScreen) {
    mockScreens.push({ name: props.name, options: props.options });
    return null;
  }
  Tabs.Screen = TabsScreen;

  return { Tabs };
});

jest.mock('@/features/auth', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');
  return {
    ProtectedRouteGate: ({ children }: { children: ReactNode }) =>
      React.createElement(View, { testID: 'gate' }, children),
  };
});

jest.mock('@/hooks/useColorScheme', () => ({
  useColorScheme: () => mockScheme,
}));

jest.mock('react-native-paper', () => ({
  ...jest.requireActual('react-native-paper'),
  useTheme: () => mockTheme,
}));

jest.mock('@expo/vector-icons', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    MaterialCommunityIcons: ({
      name,
      color,
      size,
    }: {
      name: string;
      color: string;
      size: number;
    }) => React.createElement(Text, null, `${name}|${color}|${size}`),
  };
});

function screenByName(name: string): RecordedScreen {
  const screen = mockScreens.find((entry) => entry.name === name);
  if (!screen) {
    throw new Error(`Tab screen "${name}" was not registered`);
  }
  return screen;
}

async function renderIcon(name: string, focused: boolean, color = '#ABCDEF') {
  const icon = screenByName(name).options.tabBarIcon({ color, focused });
  return render(<>{icon}</>);
}

describe('TabLayout', () => {
  beforeEach(() => {
    mockTabs.length = 0;
    mockScreens.length = 0;
    mockScheme = 'light';
  });

  it('renders the tabs inside the protected route gate', async () => {
    const view = await render(<TabLayout />);

    expect(within(view.getByTestId('gate')).getByTestId('tabs')).toBeTruthy();
  });

  it('registers the five tabs in order with their titles', async () => {
    await render(<TabLayout />);

    expect(mockScreens.map((screen) => [screen.name, screen.options.title])).toEqual([
      ['index', 'Home'],
      ['transactions', 'Transactions'],
      ['budgets', 'Budgets'],
      ['analytics', 'Analytics'],
      ['profile', 'Profile'],
    ]);
  });

  it('only registers tabs that exist as route files', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as { existsSync: (path: string) => boolean };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path') as { resolve: (...parts: string[]) => string };
    const tabsDir = path.resolve(__dirname, '../../app/(tabs)');

    for (const name of ['index', 'transactions', 'budgets', 'analytics', 'profile']) {
      expect(fs.existsSync(path.resolve(tabsDir, `${name}.tsx`))).toBe(true);
    }
  });

  describe('screen options', () => {
    it('shows headers and styles them from the paper theme', async () => {
      await render(<TabLayout />);
      const options = mockTabs.at(-1)?.screenOptions;

      expect(options).toMatchObject({
        headerShown: true,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: mockTheme.colors.surface },
        headerTintColor: mockTheme.colors.onSurface,
      });
    });

    it('styles the tab bar from the light navigation colors', async () => {
      await render(<TabLayout />);
      const options = mockTabs.at(-1)?.screenOptions;
      const nav = navigationColors.light;

      expect(options).toMatchObject({
        tabBarActiveTintColor: nav.tint,
        tabBarInactiveTintColor: nav.tabIconDefault,
        tabBarStyle: { backgroundColor: mockTheme.colors.surface, borderTopColor: nav.border },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      });
    });

    it('uses the dark navigation colors in dark mode', async () => {
      mockScheme = 'dark';
      await render(<TabLayout />);
      const options = mockTabs.at(-1)?.screenOptions;
      const nav = navigationColors.dark;

      expect(options).toMatchObject({
        tabBarActiveTintColor: nav.tint,
        tabBarInactiveTintColor: nav.tabIconDefault,
        tabBarStyle: { borderTopColor: nav.border },
      });
      expect(nav.tint).not.toBe(navigationColors.light.tint);
    });
  });

  describe('tab icons', () => {
    it.each([
      ['index', navIcons.homeActive, navIcons.home],
      ['budgets', navIcons.budgetsActive, navIcons.budgets],
      ['analytics', navIcons.analyticsActive, navIcons.analytics],
      ['profile', navIcons.profileActive, navIcons.profile],
    ])('%s switches to a filled icon when focused', async (name, active, inactive) => {
      await render(<TabLayout />);

      const focused = await renderIcon(name, true);
      expect(focused.getByText(`${active}|#ABCDEF|${iconSizes.lg}`)).toBeTruthy();
      await focused.unmount();

      const unfocused = await renderIcon(name, false);
      expect(unfocused.getByText(`${inactive}|#ABCDEF|${iconSizes.lg}`)).toBeTruthy();
    });

    it('transactions keeps the same icon whether focused or not', async () => {
      await render(<TabLayout />);

      const focused = await renderIcon('transactions', true);
      expect(focused.getByText(`${navIcons.transactions}|#ABCDEF|${iconSizes.lg}`)).toBeTruthy();
      await focused.unmount();

      const unfocused = await renderIcon('transactions', false);
      expect(unfocused.getByText(`${navIcons.transactions}|#ABCDEF|${iconSizes.lg}`)).toBeTruthy();
    });

    it('passes the tint color through to the icon', async () => {
      await render(<TabLayout />);

      const icon = await renderIcon('index', false, '#123456');

      expect(icon.getByText(`${navIcons.home}|#123456|${iconSizes.lg}`)).toBeTruthy();
    });
  });
});
