import { DEFAULT_CURRENCY } from '@/constants/app';
import { useAppStore } from '@/stores/appStore';

describe('appStore', () => {
  const initialState = useAppStore.getState();

  afterEach(() => {
    useAppStore.setState(initialState, true);
  });

  it('starts with the default currency', () => {
    expect(useAppStore.getState().currency).toBe(DEFAULT_CURRENCY);
    expect(useAppStore.getState().currency).toBe('MYR');
  });

  it('exposes a setCurrency action', () => {
    expect(typeof useAppStore.getState().setCurrency).toBe('function');
  });

  it('updates the currency through setCurrency', () => {
    useAppStore.getState().setCurrency('MYR');

    expect(useAppStore.getState().currency).toBe('MYR');
  });

  it('only replaces the currency and keeps the action intact', () => {
    const { setCurrency } = useAppStore.getState();

    setCurrency('MYR');

    expect(useAppStore.getState().setCurrency).toBe(setCurrency);
  });

  it('notifies subscribers when the state is set', () => {
    const listener = jest.fn();
    const unsubscribe = useAppStore.subscribe(listener);

    useAppStore.getState().setCurrency('MYR');

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].currency).toBe('MYR');

    unsubscribe();
    useAppStore.getState().setCurrency('MYR');

    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('lets selectors read the currency the way screens do', () => {
    const select = (state: ReturnType<typeof useAppStore.getState>) => state.currency;

    expect(select(useAppStore.getState())).toBe(DEFAULT_CURRENCY);
  });

  it('restores the initial state between tests', () => {
    expect(useAppStore.getState().currency).toBe(DEFAULT_CURRENCY);
    expect(useAppStore.getState().setCurrency).toBe(initialState.setCurrency);
  });
});
