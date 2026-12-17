import {
  addMonths,
  endOfMonth,
  parseMonthKey,
  startOfMonth,
  toDateOnlyString,
  toMonthKey,
} from '@/utils/date';
import { useAnalyticsFiltersStore } from '@/features/analytics/stores/analyticsFiltersStore';

function rangeForMonth(monthKey: string) {
  const monthDate = parseMonthKey(monthKey);
  return {
    dateFrom: toDateOnlyString(startOfMonth(monthDate)),
    dateTo: toDateOnlyString(endOfMonth(monthDate)),
  };
}

describe('useAnalyticsFiltersStore', () => {
  beforeEach(() => {
    useAnalyticsFiltersStore.getState().resetFilters();
  });

  it('starts on the current month with no custom dates', () => {
    const today = new Date();
    const state = useAnalyticsFiltersStore.getState();

    expect(state.period).toBe('month');
    expect(state.monthKey).toBe(toMonthKey(today));
    expect(state.year).toBe(today.getFullYear());
    expect(state.dateFrom).toBeNull();
    expect(state.dateTo).toBeNull();
  });

  it('changes the period without clearing the other filters', () => {
    useAnalyticsFiltersStore.setState({
      monthKey: '2026-06',
      year: 2024,
      dateFrom: '2026-06-01',
      dateTo: '2026-06-10',
    });

    useAnalyticsFiltersStore.getState().setPeriod('year');

    expect(useAnalyticsFiltersStore.getState()).toEqual(
      expect.objectContaining({
        period: 'year',
        monthKey: '2026-06',
        year: 2024,
        dateFrom: '2026-06-01',
        dateTo: '2026-06-10',
      }),
    );
  });

  it('keeps an existing custom range when switching to a date range', () => {
    useAnalyticsFiltersStore.setState({
      period: 'month',
      monthKey: '2026-06',
      dateFrom: '2026-01-02',
      dateTo: '2026-01-20',
    });

    useAnalyticsFiltersStore.getState().setPeriod('custom');

    expect(useAnalyticsFiltersStore.getState()).toEqual(
      expect.objectContaining({
        period: 'custom',
        dateFrom: '2026-01-02',
        dateTo: '2026-01-20',
      }),
    );
  });

  it.each([
    { dateFrom: '2026-06-04', dateTo: null },
    { dateFrom: null, dateTo: '2026-06-18' },
    { dateFrom: null, dateTo: null },
  ])(
    'fills the viewed month when the custom range is incomplete ($dateFrom, $dateTo)',
    ({ dateFrom, dateTo }) => {
      useAnalyticsFiltersStore.setState({
        period: 'year',
        monthKey: '2024-02',
        dateFrom,
        dateTo,
      });

      useAnalyticsFiltersStore.getState().setPeriod('custom');

      expect(useAnalyticsFiltersStore.getState()).toEqual(
        expect.objectContaining({
          period: 'custom',
          ...rangeForMonth('2024-02'),
        }),
      );
      expect(useAnalyticsFiltersStore.getState().dateTo).toBe('2024-02-29');
    },
  );

  it('replaces the month key and shifts it across year boundaries', () => {
    useAnalyticsFiltersStore.setState({ monthKey: '2026-01', year: 2026, period: 'month' });

    useAnalyticsFiltersStore.getState().setMonthKey('2026-12');
    expect(useAnalyticsFiltersStore.getState().monthKey).toBe('2026-12');

    useAnalyticsFiltersStore.getState().shiftMonth(1);
    expect(useAnalyticsFiltersStore.getState()).toEqual(
      expect.objectContaining({ monthKey: '2027-01', year: 2026, period: 'month' }),
    );

    useAnalyticsFiltersStore.getState().shiftMonth(-2);
    expect(useAnalyticsFiltersStore.getState().monthKey).toBe(
      toMonthKey(addMonths(parseMonthKey('2027-01'), -2)),
    );
  });

  it('replaces the year and shifts it without changing the month key', () => {
    useAnalyticsFiltersStore.setState({ year: 2026, monthKey: '2026-06' });

    useAnalyticsFiltersStore.getState().setYear(2030);
    expect(useAnalyticsFiltersStore.getState().year).toBe(2030);

    useAnalyticsFiltersStore.getState().shiftYear(-2);
    expect(useAnalyticsFiltersStore.getState()).toEqual(
      expect.objectContaining({ year: 2028, monthKey: '2026-06' }),
    );
  });

  it('updates each custom date independently', () => {
    useAnalyticsFiltersStore.getState().setDateFrom('2026-03-01');
    useAnalyticsFiltersStore.getState().setDateTo('2026-03-31');
    expect(useAnalyticsFiltersStore.getState()).toEqual(
      expect.objectContaining({ dateFrom: '2026-03-01', dateTo: '2026-03-31' }),
    );

    useAnalyticsFiltersStore.getState().setDateFrom(null);
    useAnalyticsFiltersStore.getState().setDateTo(null);
    expect(useAnalyticsFiltersStore.getState().dateFrom).toBeNull();
    expect(useAnalyticsFiltersStore.getState().dateTo).toBeNull();
  });

  it('resets every filter to the current month', () => {
    useAnalyticsFiltersStore.setState({
      period: 'custom',
      monthKey: '2020-01',
      year: 1999,
      dateFrom: '2020-01-01',
      dateTo: '2020-01-31',
    });

    const today = new Date();
    useAnalyticsFiltersStore.getState().resetFilters();

    expect(useAnalyticsFiltersStore.getState()).toEqual(
      expect.objectContaining({
        period: 'month',
        monthKey: toMonthKey(today),
        year: today.getFullYear(),
        dateFrom: null,
        dateTo: null,
      }),
    );
  });
});
