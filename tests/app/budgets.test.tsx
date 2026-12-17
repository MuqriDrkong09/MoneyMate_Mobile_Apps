import { act, render } from '@testing-library/react-native';

import BudgetsScreen from '@routes/(tabs)/budgets';
import { DEFAULT_CURRENCY } from '@/constants/app';
import { useAppStore } from '@/stores/appStore';

const mockViewProps: Array<{ currency: string }> = [];

jest.mock('@/features/budgets', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const React = require('react');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Text } = require('react-native');
  return {
    BudgetsScreenView: (props: { currency: string }) => {
      mockViewProps.push(props);
      return React.createElement(Text, null, `budgets-view:${props.currency}`);
    },
  };
});

describe('BudgetsScreen', () => {
  beforeEach(() => {
    mockViewProps.length = 0;
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
  });

  afterAll(() => {
    useAppStore.setState({ currency: DEFAULT_CURRENCY });
  });

  it('renders the budgets screen view', async () => {
    const view = await render(<BudgetsScreen />);

    expect(view.getByText(/^budgets-view:/)).toBeTruthy();
  });

  it('passes the default currency from the app store', async () => {
    const view = await render(<BudgetsScreen />);

    expect(mockViewProps.at(-1)).toEqual({ currency: DEFAULT_CURRENCY });
    expect(view.getByText(`budgets-view:${DEFAULT_CURRENCY}`)).toBeTruthy();
  });

  it('passes only the currency prop to the view', async () => {
    await render(<BudgetsScreen />);

    expect(Object.keys(mockViewProps.at(-1) ?? {})).toEqual(['currency']);
  });

  it('reads the current currency from the store', async () => {
    // The app currently supports MYR only, so cast to exercise store reactivity.
    useAppStore.setState({ currency: 'USD' as never });

    const view = await render(<BudgetsScreen />);

    expect(mockViewProps.at(-1)).toEqual({ currency: 'USD' });
    expect(view.getByText('budgets-view:USD')).toBeTruthy();
  });

  it('re-renders when the store currency changes', async () => {
    const view = await render(<BudgetsScreen />);
    expect(view.getByText(`budgets-view:${DEFAULT_CURRENCY}`)).toBeTruthy();

    await act(async () => {
      useAppStore.setState({ currency: 'EUR' as never });
    });

    expect(view.getByText('budgets-view:EUR')).toBeTruthy();
    expect(mockViewProps.at(-1)).toEqual({ currency: 'EUR' });
  });
});
