import type { ReactNode } from 'react';
import { render } from '@testing-library/react-native';

import RecurringLayout from '@routes/recurring/_layout';

declare const __dirname: string;

interface RecordedScreen {
  name: string;
  options?: Record<string, unknown>;
}

const mockScreens: RecordedScreen[] = [];
let mockStackRenders = 0;

jest.mock('expo-router', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text, View } = require('react-native');

  function Stack({ children }: { children: ReactNode }) {
    mockStackRenders += 1;
    return React.createElement(View, null, children);
  }
  function StackScreen({ name, options }: RecordedScreen) {
    mockScreens.push({ name, options });
    return React.createElement(Text, null, name);
  }
  Stack.Screen = StackScreen;

  return { Stack };
});

function screenByName(name: string): RecordedScreen {
  const screen = mockScreens.find((entry) => entry.name === name);
  if (!screen) {
    throw new Error(`Stack screen "${name}" was not registered`);
  }
  return screen;
}

describe('RecurringLayout', () => {
  beforeEach(() => {
    mockScreens.length = 0;
    mockStackRenders = 0;
  });

  it('renders a single stack navigator', async () => {
    await render(<RecurringLayout />);

    expect(mockStackRenders).toBe(1);
  });

  it('registers the index and new screens in order', async () => {
    const view = await render(<RecurringLayout />);

    expect(mockScreens.map((screen) => screen.name)).toEqual(['index', 'new']);
    expect(view.getByText('index')).toBeTruthy();
    expect(view.getByText('new')).toBeTruthy();
  });

  it('titles the list screen "Recurring" with the default header', async () => {
    await render(<RecurringLayout />);

    expect(screenByName('index').options).toEqual({ title: 'Recurring' });
  });

  it('presents the add screen as a titled modal', async () => {
    await render(<RecurringLayout />);

    expect(screenByName('new').options).toEqual({
      title: 'Add recurring',
      presentation: 'modal',
    });
  });

  it('only registers screens that exist as route files', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as { existsSync: (path: string) => boolean };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path') as { resolve: (...parts: string[]) => string };
    const recurringDir = path.resolve(__dirname, '../../app/recurring');

    for (const name of ['index', 'new']) {
      expect(fs.existsSync(path.resolve(recurringDir, `${name}.tsx`))).toBe(true);
    }
  });
});
