import { addRecurringInterval, listOccurrences } from '@/features/recurring/utils/schedule';

function utc(year: number, month: number, day: number, hour = 12, minute = 0): Date {
  return new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
}

function days(dates: Date[]): string[] {
  return dates.map((date) => date.toISOString().slice(0, 10));
}

describe('addRecurringInterval', () => {
  const start = utc(2026, 1, 15);

  it('advances daily by one day', () => {
    expect(addRecurringInterval(start, 'daily').toISOString()).toBe('2026-01-16T12:00:00.000Z');
  });

  it('advances weekly by seven days', () => {
    expect(addRecurringInterval(start, 'weekly').toISOString()).toBe('2026-01-22T12:00:00.000Z');
  });

  it('advances monthly to the next distinct occurrence', () => {
    const next = addRecurringInterval(start, 'monthly');
    expect(next.toISOString().slice(0, 10)).toBe('2026-02-15');
    const again = addRecurringInterval(next, 'monthly');
    expect(again.toISOString().slice(0, 10)).toBe('2026-03-15');
  });

  it('advances yearly by one year', () => {
    expect(addRecurringInterval(start, 'yearly').toISOString()).toBe('2027-01-15T12:00:00.000Z');
  });

  it('does not change the date it was given', () => {
    const original = utc(2026, 1, 15);
    const snapshot = original.getTime();

    for (const frequency of ['daily', 'weekly', 'monthly', 'yearly'] as const) {
      addRecurringInterval(original, frequency);
    }

    expect(original.getTime()).toBe(snapshot);
  });

  it('returns a new Date instance', () => {
    expect(addRecurringInterval(start, 'daily')).not.toBe(start);
  });

  it('keeps the time of day', () => {
    const evening = utc(2026, 1, 15, 21, 45);

    for (const frequency of ['daily', 'weekly', 'monthly', 'yearly'] as const) {
      const next = addRecurringInterval(evening, frequency);
      expect(next.getUTCHours()).toBe(21);
      expect(next.getUTCMinutes()).toBe(45);
    }
  });

  it('rolls over month and year boundaries', () => {
    expect(days([addRecurringInterval(utc(2026, 12, 31), 'daily')])).toEqual(['2027-01-01']);
    expect(days([addRecurringInterval(utc(2026, 12, 28), 'weekly')])).toEqual(['2027-01-04']);
    expect(days([addRecurringInterval(utc(2026, 12, 15), 'monthly')])).toEqual(['2027-01-15']);
  });

  it('crosses February correctly in leap and non-leap years', () => {
    expect(days([addRecurringInterval(utc(2028, 2, 28), 'daily')])).toEqual(['2028-02-29']);
    expect(days([addRecurringInterval(utc(2026, 2, 28), 'daily')])).toEqual(['2026-03-01']);
  });

  // Matches Postgres `interval '1 month'` / `'1 year'`: clamp to the last day of the month.
  describe('end-of-month clamping', () => {
    it('clamps monthly schedules to the last day of a shorter month', () => {
      expect(days([addRecurringInterval(utc(2026, 1, 31), 'monthly')])).toEqual(['2026-02-28']);
      expect(days([addRecurringInterval(utc(2028, 1, 31), 'monthly')])).toEqual(['2028-02-29']);
      expect(days([addRecurringInterval(utc(2026, 3, 31), 'monthly')])).toEqual(['2026-04-30']);
    });

    it('keeps the day when the next month is long enough', () => {
      expect(days([addRecurringInterval(utc(2026, 1, 30), 'monthly')])).toEqual(['2026-02-28']);
      expect(days([addRecurringInterval(utc(2026, 5, 31), 'monthly')])).toEqual(['2026-06-30']);
      expect(days([addRecurringInterval(utc(2026, 7, 31), 'monthly')])).toEqual(['2026-08-31']);
    });

    it('clamps a leap day for yearly schedules', () => {
      expect(days([addRecurringInterval(utc(2028, 2, 29), 'yearly')])).toEqual(['2029-02-28']);
      expect(days([addRecurringInterval(utc(2028, 2, 29), 'yearly')])).not.toContain('2029-03-01');
    });

    it('keeps the time of day when clamping', () => {
      const next = addRecurringInterval(utc(2026, 1, 31, 21, 45), 'monthly');
      expect(next.toISOString()).toBe('2026-02-28T21:45:00.000Z');
    });

    it('chains from the previous result like the stored next_run_at', () => {
      const dates = listOccurrences({
        start: utc(2026, 1, 31),
        until: utc(2026, 12, 31),
        frequency: 'monthly',
        limit: 4,
      });
      expect(days(dates)).toEqual(['2026-01-31', '2026-02-28', '2026-03-28', '2026-04-28']);
    });
  });
});

describe('listOccurrences', () => {
  it('stops at the optional end date', () => {
    const dates = listOccurrences({
      start: utc(2026, 12, 1),
      until: utc(2026, 12, 20),
      frequency: 'weekly',
      end: utc(2026, 12, 10),
    });
    expect(days(dates)).toEqual(['2026-12-01', '2026-12-08']);
  });

  it('includes the start date and the until date when they fall on a run', () => {
    const dates = listOccurrences({
      start: utc(2026, 3, 1),
      until: utc(2026, 3, 3),
      frequency: 'daily',
    });

    expect(days(dates)).toEqual(['2026-03-01', '2026-03-02', '2026-03-03']);
  });

  it('includes an occurrence that falls exactly on the end date', () => {
    const dates = listOccurrences({
      start: utc(2026, 3, 1),
      until: utc(2026, 3, 31),
      frequency: 'weekly',
      end: utc(2026, 3, 15),
    });

    expect(days(dates)).toEqual(['2026-03-01', '2026-03-08', '2026-03-15']);
  });

  it('treats a null end date as no end', () => {
    const withNull = listOccurrences({
      start: utc(2026, 3, 1),
      until: utc(2026, 3, 22),
      frequency: 'weekly',
      end: null,
    });
    const withoutEnd = listOccurrences({
      start: utc(2026, 3, 1),
      until: utc(2026, 3, 22),
      frequency: 'weekly',
    });

    expect(days(withNull)).toEqual(['2026-03-01', '2026-03-08', '2026-03-15', '2026-03-22']);
    expect(days(withNull)).toEqual(days(withoutEnd));
  });

  it('returns nothing when the start is after the until date', () => {
    expect(
      listOccurrences({ start: utc(2026, 3, 10), until: utc(2026, 3, 1), frequency: 'daily' }),
    ).toEqual([]);
  });

  it('returns nothing when the end date is before the start', () => {
    expect(
      listOccurrences({
        start: utc(2026, 3, 10),
        until: utc(2026, 4, 10),
        frequency: 'daily',
        end: utc(2026, 3, 9),
      }),
    ).toEqual([]);
  });

  it('stops at whichever comes first: until or end', () => {
    const untilFirst = listOccurrences({
      start: utc(2026, 3, 1),
      until: utc(2026, 3, 3),
      frequency: 'daily',
      end: utc(2026, 3, 30),
    });

    expect(days(untilFirst)).toEqual(['2026-03-01', '2026-03-02', '2026-03-03']);
  });

  it('lists occurrences for every frequency', () => {
    const base = { start: utc(2026, 1, 1), until: utc(2028, 1, 1) };

    expect(days(listOccurrences({ ...base, frequency: 'monthly', limit: 3 }))).toEqual([
      '2026-01-01',
      '2026-02-01',
      '2026-03-01',
    ]);
    expect(days(listOccurrences({ ...base, frequency: 'yearly' }))).toEqual([
      '2026-01-01',
      '2027-01-01',
      '2028-01-01',
    ]);
    expect(days(listOccurrences({ ...base, frequency: 'weekly', limit: 2 }))).toEqual([
      '2026-01-01',
      '2026-01-08',
    ]);
  });

  describe('limit', () => {
    it('defaults to 24 occurrences', () => {
      const dates = listOccurrences({
        start: utc(2026, 1, 1),
        until: utc(2030, 1, 1),
        frequency: 'daily',
      });

      expect(dates).toHaveLength(24);
      expect(days(dates).at(-1)).toBe('2026-01-24');
    });

    it('honors a custom limit', () => {
      const dates = listOccurrences({
        start: utc(2026, 1, 1),
        until: utc(2030, 1, 1),
        frequency: 'daily',
        limit: 5,
      });

      expect(days(dates)).toEqual([
        '2026-01-01',
        '2026-01-02',
        '2026-01-03',
        '2026-01-04',
        '2026-01-05',
      ]);
    });

    it('allows more than the default when asked', () => {
      const dates = listOccurrences({
        start: utc(2026, 1, 1),
        until: utc(2026, 3, 1),
        frequency: 'daily',
        limit: 100,
      });

      expect(dates).toHaveLength(60);
    });

    it('returns nothing for a limit of zero', () => {
      expect(
        listOccurrences({
          start: utc(2026, 1, 1),
          until: utc(2026, 2, 1),
          frequency: 'daily',
          limit: 0,
        }),
      ).toEqual([]);
    });
  });

  it('returns ascending dates that are separate Date instances', () => {
    const start = utc(2026, 1, 1);
    const dates = listOccurrences({ start, until: utc(2026, 1, 5), frequency: 'daily' });

    expect(dates[0]).not.toBe(start);
    expect(dates[0].getTime()).toBe(start.getTime());
    for (let index = 1; index < dates.length; index += 1) {
      expect(dates[index].getTime()).toBeGreaterThan(dates[index - 1].getTime());
    }
  });

  it('does not change the dates it was given', () => {
    const start = utc(2026, 1, 1);
    const until = utc(2026, 1, 10);
    const end = utc(2026, 1, 5);
    const snapshot = [start.getTime(), until.getTime(), end.getTime()];

    listOccurrences({ start, until, frequency: 'daily', end });

    expect([start.getTime(), until.getTime(), end.getTime()]).toEqual(snapshot);
  });
});
