import { Platform } from 'react-native';
import { render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import AboutModal from '@routes/modal';

const mockStatusBar = jest.fn();

jest.mock('expo-status-bar', () => ({
  StatusBar: (props: { style?: string }) => {
    mockStatusBar(props);
    return null;
  },
}));

async function renderModal() {
  return render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <PaperProvider>
        <AboutModal />
      </PaperProvider>
    </SafeAreaProvider>,
  );
}

describe('AboutModal', () => {
  beforeEach(() => {
    mockStatusBar.mockClear();
  });

  it('shows the app name and description', async () => {
    const view = await renderModal();

    expect(view.getByText('MoneyMate')).toBeTruthy();
    expect(
      view.getByText(
        'A personal finance tracker for monitoring balances, budgets, and spending — built with Expo and React Native.',
      ),
    ).toBeTruthy();
  });

  it('uses a light status bar on iOS', async () => {
    jest.replaceProperty(Platform, 'OS', 'ios');

    await renderModal();

    expect(mockStatusBar).toHaveBeenCalledWith(expect.objectContaining({ style: 'light' }));
  });

  it('uses an automatic status bar on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');

    await renderModal();

    expect(mockStatusBar).toHaveBeenCalledWith(expect.objectContaining({ style: 'auto' }));
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });
});
