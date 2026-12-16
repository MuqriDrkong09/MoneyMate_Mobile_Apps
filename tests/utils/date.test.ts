import {
  addMonths,
  endOfMonth,
  formatDateOnlyLabel,
  formatMonthLabel,
  formatRelativeDate,
  getLocalDateParts,
  isWithinRange,
  localNoonIso,
  parseDateOnlyString,
  parseMonthKey,
  shiftDateOnlyString,
  startOfDay,
  startOfMonth,
  toDateOnlyString,
  toMonthKey,
} from '@/utils/date';

describe('date utils', () => {
  describe('local date parts and boundaries', () => {
    it('reads the year, zero-based month, and day in local time', () => {
      expect(getLocalDateParts(new Date(2026, 11, 14, 23, 59))).toEqual({
        year: 2026,
        month: 11,
        day: 14,
      });
    });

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
      expect(end.getMilliseconds()).toBe(999);
    });

    it('ends February on the 28th, or the 29th in a leap year', () => {
      expect(endOfMonth(new Date(2026, 1, 10)).getDate()).toBe(28);
      expect(endOfMonth(new Date(2028, 1, 10)).getDate()).toBe(29);
    });

    it('returns the start of a local day', () => {
      const start = startOfDay(new Date(2026, 11, 14, 17, 45, 30, 500));

      expect(toDateOnlyString(start)).toBe('2026-12-14');
      expect(start.getHours()).toBe(0);
      expect(start.getMinutes()).toBe(0);
      expect(start.getSeconds()).toBe(0);
      expect(start.getMilliseconds()).toBe(0);
    });
  });

  describe('addMonths', () => {
    it('moves forward and backward while keeping the day', () => {
      expect(toDateOnlyString(addMonths(new Date(2026, 5, 15), 1))).toBe('2026-07-15');
      expect(toDateOnlyString(addMonths(new Date(2026, 5, 15), -2))).toBe('2026-04-15');
    });

    it('crosses year boundaries', () => {
      expect(toDateOnlyString(addMonths(new Date(2026, 11, 20), 1))).toBe('2027-01-20');
      expect(toDateOnlyString(addMonths(new Date(2026, 0, 20), -1))).toBe('2025-12-20');
    });

    it('clamps the day to the last day of a shorter month', () => {
      expect(toDateOnlyString(addMonths(new Date(2026, 0, 31), 1))).toBe('2026-02-28');
      expect(toDateOnlyString(addMonths(new Date(2028, 0, 31), 1))).toBe('2028-02-29');
      expect(toDateOnlyString(addMonths(new Date(2026, 2, 31), -1))).toBe('2026-02-28');
    });

    it('returns the same month for a zero delta', () => {
      expect(toDateOnlyString(addMonths(new Date(2026, 5, 15), 0))).toBe('2026-06-15');
    });
  });

  describe('month keys', () => {
    it('formats and parses month keys', () => {
      const date = new Date(2026, 11, 14);
      expect(toMonthKey(date)).toBe('2026-12');
      expect(toMonthKey(parseMonthKey('2026-12'))).toBe('2026-12');
    });

    it('pads single-digit months', () => {
      expect(toMonthKey(new Date(2026, 0, 5))).toBe('2026-01');
    });

    it('parses a month key to local noon on the first day', () => {
      const parsed = parseMonthKey('2026-03');

      expect(parsed.getFullYear()).toBe(2026);
      expect(parsed.getMonth()).toBe(2);
      expect(parsed.getDate()).toBe(1);
      expect(parsed.getHours()).toBe(12);
    });

    it('rejects an invalid month key', () => {
      expect(() => parseMonthKey('12-2026')).toThrow('Invalid month key: 12-2026');
      expect(() => parseMonthKey('2026-1')).toThrow('Invalid month key: 2026-1');
      expect(() => parseMonthKey('')).toThrow('Invalid month key: ');
    });
  });

  describe('isWithinRange', () => {
    const start = startOfMonth(new Date(2026, 11, 1));
    const end = endOfMonth(new Date(2026, 11, 1));

    it('checks inclusive date ranges', () => {
      expect(isWithinRange('2026-12-01T08:00:00.000Z', start, end)).toBe(true);
      expect(isWithinRange('2026-11-30T12:00:00.000Z', start, end)).toBe(false);
    });

    it('includes the first and last instants of the range', () => {
      expect(isWithinRange(start.toISOString(), start, end)).toBe(true);
      expect(isWithinRange(end.toISOString(), start, end)).toBe(true);
      expect(isWithinRange(new Date(end.getTime() + 1).toISOString(), start, end)).toBe(false);
      expect(isWithinRange(new Date(start.getTime() - 1).toISOString(), start, end)).toBe(false);
    });

    it('returns false for a value that is not a date', () => {
      expect(isWithinRange('not-a-date', start, end)).toBe(false);
      expect(isWithinRange('', start, end)).toBe(false);
    });
  });

  describe('formatRelativeDate', () => {
    const now = new Date(2026, 11, 14, 15, 0, 0);

    it('formats relative dates', () => {
      expect(formatRelativeDate(new Date(2026, 11, 14, 9, 0, 0).toISOString(), now)).toBe('Today');
      expect(formatRelativeDate(new Date(2026, 11, 13, 9, 0, 0).toISOString(), now)).toBe(
        'Yesterday',
      );
    });

    it('treats a late-night time on the same day as today', () => {
      expect(formatRelativeDate(new Date(2026, 11, 14, 23, 59, 0).toISOString(), now)).toBe(
        'Today',
      );
    });

    it('shows the short weekday for dates two to six days ago', () => {
      for (const daysAgo of [2, 3, 6]) {
        const target = new Date(2026, 11, 14 - daysAgo, 9, 0, 0);

        expect(formatRelativeDate(target.toISOString(), now)).toBe(
          target.toLocaleDateString(undefined, { weekday: 'short' }),
        );
      }
    });

    it('shows month and day from a week ago onward', () => {
      const target = new Date(2026, 11, 7, 9, 0, 0);

      expect(formatRelativeDate(target.toISOString(), now)).toBe(
        startOfDay(target).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      );
    });

    it('shows month and day for future dates', () => {
      const target = new Date(2026, 11, 20, 9, 0, 0);

      expect(formatRelativeDate(target.toISOString(), now)).toBe(
        startOfDay(target).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      );
    });

    it('uses the current time when no reference is given', () => {
      jest.useFakeTimers().setSystemTime(new Date(2026, 11, 14, 15, 0, 0));
      try {
        expect(formatRelativeDate(new Date(2026, 11, 14, 8, 0, 0).toISOString())).toBe('Today');
        expect(formatRelativeDate(new Date(2026, 11, 13, 8, 0, 0).toISOString())).toBe('Yesterday');
      } finally {
        jest.useRealTimers();
      }
    });
  });

  describe('labels', () => {
    it('formats a month label with the month name and year', () => {
      const date = new Date(2026, 11, 14);

      expect(formatMonthLabel(date)).toBe(
        date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
      );
      expect(formatMonthLabel(date)).toContain('2026');
    });

    it('formats a date-only value for display', () => {
      expect(formatDateOnlyLabel('2026-12-14')).toBe(
        new Date(2026, 11, 14, 12).toLocaleDateString(undefined, {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }),
      );
    });

    it('returns the original text when the date-only value is invalid', () => {
      expect(formatDateOnlyLabel('14/12/2026')).toBe('14/12/2026');
      expect(formatDateOnlyLabel('')).toBe('');
    });
  });

  describe('date-only strings', () => {
    it('formats a local date as YYYY-MM-DD with padding', () => {
      expect(toDateOnlyString(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05');
      expect(toDateOnlyString(new Date(2026, 11, 31, 0, 0))).toBe('2026-12-31');
    });

    it('parses a date-only value as local noon', () => {
      const parsed = parseDateOnlyString('2026-03-09');

      expect(parsed.getFullYear()).toBe(2026);
      expect(parsed.getMonth()).toBe(2);
      expect(parsed.getDate()).toBe(9);
      expect(parsed.getHours()).toBe(12);
    });

    it('round-trips through the formatter', () => {
      expect(toDateOnlyString(parseDateOnlyString('2028-02-29'))).toBe('2028-02-29');
    });

    it('rejects a value that is not YYYY-MM-DD', () => {
      expect(() => parseDateOnlyString('15/12/2026')).toThrow('Invalid date: 15/12/2026');
      expect(() => parseDateOnlyString('2026-1-5')).toThrow('Invalid date: 2026-1-5');
      expect(() => parseDateOnlyString('')).toThrow('Invalid date: ');
    });

    it('shifts a calendar date without changing the time zone day', () => {
      const from = new Date(2026, 11, 31, 22, 0, 0);
      expect(toDateOnlyString(from)).toBe('2026-12-31');
      expect(shiftDateOnlyString(1, from)).toBe('2027-01-01');
      expect(shiftDateOnlyString(-1, from)).toBe('2026-12-30');
      expect(shiftDateOnlyString(0, from)).toBe('2026-12-31');
    });

    it('shifts across month ends and leap days', () => {
      expect(shiftDateOnlyString(1, new Date(2028, 1, 28))).toBe('2028-02-29');
      expect(shiftDateOnlyString(1, new Date(2026, 1, 28))).toBe('2026-03-01');
      expect(shiftDateOnlyString(-30, new Date(2026, 2, 1))).toBe('2026-01-30');
    });
  });

  describe('defaults to the current time', () => {
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date(2026, 11, 14, 15, 30, 0));
    });

    afterEach(() => {
      jest.useRealTimers();
    });

    it('uses today when no date is passed', () => {
      expect(getLocalDateParts()).toEqual({ year: 2026, month: 11, day: 14 });
      expect(toDateOnlyString()).toBe('2026-12-14');
      expect(toMonthKey()).toBe('2026-12');
      expect(toDateOnlyString(startOfDay())).toBe('2026-12-14');
      expect(toDateOnlyString(startOfMonth())).toBe('2026-12-01');
      expect(toDateOnlyString(endOfMonth())).toBe('2026-12-31');
      expect(formatMonthLabel()).toBe(
        new Date(2026, 11, 14).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
      );
    });

    it('shifts from today when no starting date is passed', () => {
      expect(shiftDateOnlyString(1)).toBe('2026-12-15');
      expect(shiftDateOnlyString(-14)).toBe('2026-11-30');
    });
  });

  describe('localNoonIso', () => {
    it('returns local noon for the reference day', () => {
      const iso = localNoonIso(0, new Date(2026, 11, 14, 8, 15));
      const parsed = new Date(iso);

      expect(toDateOnlyString(parsed)).toBe('2026-12-14');
      expect(parsed.getHours()).toBe(12);
      expect(parsed.getMinutes()).toBe(0);
    });

    it('offsets the day forward and backward', () => {
      const now = new Date(2026, 11, 14, 8, 15);

      expect(toDateOnlyString(new Date(localNoonIso(3, now)))).toBe('2026-12-17');
      expect(toDateOnlyString(new Date(localNoonIso(-14, now)))).toBe('2026-11-30');
    });

    it('uses the current day when no reference is given', () => {
      jest.useFakeTimers().setSystemTime(new Date(2026, 11, 14, 22, 0, 0));
      try {
        expect(toDateOnlyString(new Date(localNoonIso(0)))).toBe('2026-12-14');
        expect(toDateOnlyString(new Date(localNoonIso(1)))).toBe('2026-12-15');
      } finally {
        jest.useRealTimers();
      }
    });
  });
});
