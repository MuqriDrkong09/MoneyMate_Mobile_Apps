import { act, render } from '@testing-library/react-native';

import RecurringScreen from '@routes/recurring/index';
import { DEFAULT_CURRENCY } from '@/constants/app';
import { useAppStore } from '@/stores/appStore';

const mockViewProps: Array<{ currency: string }> = [];

jest.mock('@/features/recurring/components/RecurringScreenView', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    RecurringScreenView: (props: { currency: string }) => {
      mockViewProps.push(props);
      return React.createElement(Text, null, `recurring-view:${props.currency}`);
    },
  };
});

describe('RecurringScreen', () => {
  beforeEach(() => {
    mockViewProps.length = 0;
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
  });

  afterAll(() => {
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
  });

  it('renders the recurring screen view', async () => {
    const view = await render(<RecurringScreen />);

    expect(view.getByText(/^recurring-view:/)).toBeTruthy();
  });

  it('passes the default currency from the app store', async () => {
    const view = await render(<RecurringScreen />);

    expect(mockViewProps.at(-1)).toEqual({ currency: DEFAULT_CURRENCY });
    expect(view.getByText(`recurring-view:${DEFAULT_CURRENCY}`)).toBeTruthy();
  });

  it('passes only the currency prop to the view', async () => {
    await render(<RecurringScreen />);

    expect(Object.keys(mockViewProps.at(-1) ?? {})).toEqual(['currency']);
  });

  it('reads the current currency from the store', async () => {
    // The app currently supports MYR only, so cast to exercise store reactivity.
    useAppStore.setState({ currency: 'USD' as never });

    const view = await render(<RecurringScreen />);

    expect(mockViewProps.at(-1)).toEqual({ currency: 'USD' });
    expect(view.getByText('recurring-view:USD')).toBeTruthy();
  });

  it('re-renders when the store currency changes', async () => {
    const view = await render(<RecurringScreen />);
    expect(view.getByText(`recurring-view:${DEFAULT_CURRENCY}`)).toBeTruthy();

    await act(async () => {
      useAppStore.setState({ currency: 'EUR' as never });
    });

    expect(view.getByText('recurring-view:EUR')).toBeTruthy();
    expect(mockViewProps.at(-1)).toEqual({ currency: 'EUR' });
  });
});
