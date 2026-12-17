import type { ReactNode } from 'react';
import { render } from '@testing-library/react-native';

import TransactionIdLayout from '@routes/transaction/[id]/_layout';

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

describe('TransactionIdLayout', () => {
  beforeEach(() => {
    mockScreens.length = 0;
    mockStackRenders = 0;
  });

  it('renders a single stack navigator', async () => {
    await render(<TransactionIdLayout />);

    expect(mockStackRenders).toBe(1);
  });

  it('registers the index and edit screens in order', async () => {
    const view = await render(<TransactionIdLayout />);

    expect(mockScreens.map((screen) => screen.name)).toEqual(['index', 'edit']);
    expect(view.getByText('index')).toBeTruthy();
    expect(view.getByText('edit')).toBeTruthy();
  });

  it('titles the detail screen "Transaction" with the default header', async () => {
    await render(<TransactionIdLayout />);

    expect(screenByName('index').options).toEqual({ title: 'Transaction' });
  });

  it('presents the edit screen as a titled modal', async () => {
    await render(<TransactionIdLayout />);

    expect(screenByName('edit').options).toEqual({
      title: 'Edit transaction',
      presentation: 'modal',
    });
  });

  it('only registers screens that exist as route files', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs') as { existsSync: (path: string) => boolean };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path') as { resolve: (...parts: string[]) => string };
    const idDir = path.resolve(__dirname, '../../app/transaction/[id]');

    for (const name of ['index', 'edit']) {
      expect(fs.existsSync(path.resolve(idDir, `${name}.tsx`))).toBe(true);
    }
  });
});
