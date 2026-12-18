import { useDashboardUiStore } from '@/features/dashboard/stores/dashboardUiStore';
import { toMonthKey } from '@/utils/date';

describe('useDashboardUiStore', () => {
  beforeEach(() => {
    jest.useRealTimers();
    useDashboardUiStore.getState().resetToCurrentMonth();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('starts on the current month', () => {
    expect(useDashboardUiStore.getState().selectedMonthKey).toBe(toMonthKey(new Date()));
  });

  it('stores the selected month and keeps the actions', () => {
    const { setSelectedMonthKey, resetToCurrentMonth } = useDashboardUiStore.getState();

    setSelectedMonthKey('2026-06');

    expect(useDashboardUiStore.getState()).toEqual(
      expect.objectContaining({
        selectedMonthKey: '2026-06',
        setSelectedMonthKey,
        resetToCurrentMonth,
      }),
    );

    setSelectedMonthKey('');
    expect(useDashboardUiStore.getState().selectedMonthKey).toBe('');
  });

  it('returns to the current month', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 0, 15, 12, 0, 0));
    useDashboardUiStore.getState().setSelectedMonthKey('2025-11');

    useDashboardUiStore.getState().resetToCurrentMonth();

    expect(useDashboardUiStore.getState().selectedMonthKey).toBe('2026-01');
    expect(useDashboardUiStore.getState().selectedMonthKey).toBe(toMonthKey(new Date()));
  });

  it('notifies subscribers when the month changes', () => {
    const listener = jest.fn();
    const unsubscribe = useDashboardUiStore.subscribe(listener);

    useDashboardUiStore.getState().setSelectedMonthKey('2026-08');

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0].selectedMonthKey).toBe('2026-08');

    unsubscribe();
    useDashboardUiStore.getState().setSelectedMonthKey('2026-09');

    expect(listener).toHaveBeenCalledTimes(1);
    expect(useDashboardUiStore.getState().selectedMonthKey).toBe('2026-09');
  });
});
