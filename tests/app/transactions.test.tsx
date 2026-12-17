import { act, render } from '@testing-library/react-native';

import TransactionsScreen from '@routes/(tabs)/transactions';
import { DEFAULT_CURRENCY } from '@/constants/app';
import { useAppStore } from '@/stores/appStore';

const mockViewProps: Array<{ currency: string }> = [];

jest.mock('@/features/transactions', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    TransactionsScreenView: (props: { currency: string }) => {
      mockViewProps.push(props);
      return React.createElement(Text, null, `transactions-view:${props.currency}`);
    },
  };
});

describe('TransactionsScreen', () => {
  beforeEach(() => {
    mockViewProps.length = 0;
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
  });

  afterAll(() => {
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
  });

  it('renders the transactions screen view', async () => {
    const view = await render(<TransactionsScreen />);

    expect(view.getByText(/^transactions-view:/)).toBeTruthy();
  });

  it('passes the default currency from the app store', async () => {
    const view = await render(<TransactionsScreen />);

    expect(mockViewProps.at(-1)).toEqual({ currency: DEFAULT_CURRENCY });
    expect(view.getByText(`transactions-view:${DEFAULT_CURRENCY}`)).toBeTruthy();
  });

  it('passes only the currency prop to the view', async () => {
    await render(<TransactionsScreen />);

    expect(Object.keys(mockViewProps.at(-1) ?? {})).toEqual(['currency']);
  });

  it('reads the current currency from the store', async () => {
    // The app currently supports MYR only, so cast to exercise store reactivity.
    useAppStore.setState({ currency: 'USD' as never });

    const view = await render(<TransactionsScreen />);

    expect(mockViewProps.at(-1)).toEqual({ currency: 'USD' });
    expect(view.getByText('transactions-view:USD')).toBeTruthy();
  });

  it('re-renders when the store currency changes', async () => {
    const view = await render(<TransactionsScreen />);
    expect(view.getByText(`transactions-view:${DEFAULT_CURRENCY}`)).toBeTruthy();

    await act(async () => {
      useAppStore.setState({ currency: 'EUR' as never });
    });

    expect(view.getByText('transactions-view:EUR')).toBeTruthy();
    expect(mockViewProps.at(-1)).toEqual({ currency: 'EUR' });
  });
});
