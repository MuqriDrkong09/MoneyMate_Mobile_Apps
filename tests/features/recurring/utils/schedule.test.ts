import { addRecurringInterval, listOccurrences } from '@/features/recurring/utils/schedule';

describe('recurring schedule', () => {
  const start = new Date(Date.UTC(2026, 0, 15, 12, 0, 0));

  it('advances monthly to the next distinct occurrence', () => {
    const next = addRecurringInterval(start, 'monthly');
    expect(next.toISOString().slice(0, 10)).toBe('2026-02-15');
    const again = addRecurringInterval(next, 'monthly');
    expect(again.toISOString().slice(0, 10)).toBe('2026-03-15');
  });

  it('stops at the optional end date', () => {
    const dates = listOccurrences({
      start: new Date(Date.UTC(2026, 11, 1, 12)),
      until: new Date(Date.UTC(2026, 11, 20, 12)),
      frequency: 'weekly',
      end: new Date(Date.UTC(2026, 11, 10, 12)),
    });
    expect(dates.map((date) => date.toISOString().slice(0, 10))).toEqual([
      '2026-12-01',
      '2026-12-08',
    ]);
  });
});
