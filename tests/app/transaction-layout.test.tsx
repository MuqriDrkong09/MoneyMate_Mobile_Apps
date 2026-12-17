import type { ReactNode } from 'react';
import { render } from '@testing-library/react-native';

import TransactionLayout from '@routes/transaction/_layout';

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

describe('TransactionLayout', () => {
  beforeEach(() => {
    mockScreens.length = 0;
    mockStackRenders = 0;
  });

  it('renders a single stack navigator', async () => {
    await render(<TransactionLayout />);

    expect(mockStackRenders).toBe(1);
  });

  it('registers the new and [id] screens in order', async () => {
    const view = await render(<TransactionLayout />);

    expect(mockScreens.map((screen) => screen.name)).toEqual(['new', '[id]']);
    expect(view.getByText('new')).toBeTruthy();
    expect(view.getByText('[id]')).toBeTruthy();
  });

  it('presents the add transaction screen as a titled modal', async () => {
    await render(<TransactionLayout />);

    expect(screenByName('new').options).toEqual({
      title: 'Add transaction',
      presentation: 'modal',
    });
  });

  it('hides the header on the [id] group so it can supply its own', async () => {
    await render(<TransactionLayout />);

    expect(screenByName('[id]').options).toEqual({ headerShown: false });
  });

  it('only registers screens that exist as route files or folders', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as { existsSync: (path: string) => boolean };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path') as { resolve: (...parts: string[]) => string };
    const transactionDir = path.resolve(__dirname, '../../app/transaction');

    expect(fs.existsSync(path.resolve(transactionDir, 'new.tsx'))).toBe(true);
    expect(fs.existsSync(path.resolve(transactionDir, '[id]'))).toBe(true);
    expect(fs.existsSync(path.resolve(transactionDir, '[id]', '_layout.tsx'))).toBe(true);
  });
});
