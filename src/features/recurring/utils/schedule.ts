import type { RecurringFrequency } from '@/types/database';

/**
 * Add whole months in UTC, clamping to the last day of the target month.
 * Matches Postgres `interval '1 month'` (Jan 31 + 1 month = Feb 28, not Mar 3).
 */
function addMonthsClamped(date: Date, months: number): Date {
  const next = new Date(date.getTime());
  const day = next.getUTCDate();
  // Move to the 1st first so setUTCMonth cannot overflow into the following month.
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next;
}

/** Advance a UTC calendar date by one recurring interval. */
export function addRecurringInterval(date: Date, frequency: RecurringFrequency): Date {
  if (frequency === 'monthly') {
    return addMonthsClamped(date, 1);
  }
  if (frequency === 'yearly') {
    return addMonthsClamped(date, 12);
  }

  const next = new Date(date.getTime());
  next.setUTCDate(next.getUTCDate() + (frequency === 'daily' ? 1 : 7));
  return next;
}

/**
 * Occurrences from start through `until`, stopping at an optional end date.
 * Used to explain the schedule in the UI. The database job is the source of truth.
 */
export function listOccurrences(params: {
  start: Date;
  until: Date;
  frequency: RecurringFrequency;
  end?: Date | null;
  limit?: number;
}): Date[] {
  const dates: Date[] = [];
  let cursor = new Date(params.start.getTime());
  const limit = params.limit ?? 24;

  while (cursor.getTime() <= params.until.getTime() && dates.length < limit) {
    if (params.end && cursor.getTime() > params.end.getTime()) {
      break;
    }
    dates.push(new Date(cursor.getTime()));
    cursor = addRecurringInterval(cursor, params.frequency);
  }

  return dates;
}
