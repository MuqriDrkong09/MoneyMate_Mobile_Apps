import {
  endOfMonth,
  formatRelativeDate,
  isWithinRange,
  parseMonthKey,
  shiftDateOnlyString,
  startOfMonth,
  toDateOnlyString,
  toMonthKey,
} from '@/utils/date';

describe('date utils', () => {
  it('builds month boundaries in local time', () => {
    const date = new Date(2026, 2, 15, 18, 30, 0);
    const start = startOfMonth(date);
    const end = endOfMonth(date);

    expect(start.getFullYear()).toBe(2026);
    expect(start.getMonth()).toBe(2);
    expect(start.getDate()).toBe(1);
    expect(start.getHours()).toBe(0);

    expect(end.getFullYear()).toBe(2026);
    expect(end.getMonth()).toBe(2);
    expect(end.getDate()).toBe(31);
    expect(end.getHours()).toBe(23);
  });

  it('formats and parses month keys', () => {
    const date = new Date(2026, 11, 14);
    expect(toMonthKey(date)).toBe('2026-12');
    expect(toMonthKey(parseMonthKey('2026-12'))).toBe('2026-12');
  });

  it('checks inclusive date ranges', () => {
    const start = startOfMonth(new Date(2026, 11, 1));
    const end = endOfMonth(new Date(2026, 11, 1));
    expect(isWithinRange('2026-12-01T08:00:00.000Z', start, end)).toBe(true);
    expect(isWithinRange('2026-11-30T12:00:00.000Z', start, end)).toBe(false);
  });

  it('shifts a calendar date without changing the time zone day', () => {
    const from = new Date(2026, 11, 31, 22, 0, 0);
    expect(toDateOnlyString(from)).toBe('2026-12-31');
    expect(shiftDateOnlyString(1, from)).toBe('2027-01-01');
    expect(shiftDateOnlyString(-1, from)).toBe('2026-12-30');
  });

  it('formats relative dates', () => {
    const now = new Date(2026, 11, 14, 15, 0, 0);
    expect(formatRelativeDate(new Date(2026, 11, 14, 9, 0, 0).toISOString(), now)).toBe('Today');
    expect(formatRelativeDate(new Date(2026, 11, 13, 9, 0, 0).toISOString(), now)).toBe(
      'Yesterday',
    );
  });
});
