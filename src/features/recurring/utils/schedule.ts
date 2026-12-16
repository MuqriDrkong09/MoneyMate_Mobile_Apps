import type { RecurringFrequency } from '@/types/database';

/** Advance a UTC calendar date by one recurring interval. */
export function addRecurringInterval(date: Date, frequency: RecurringFrequency): Date {
  const next = new Date(date.getTime());
  if (frequency === 'daily') {
    next.setUTCDate(next.getUTCDate() + 1);
  } else if (frequency === 'weekly') {
    next.setUTCDate(next.getUTCDate() + 7);
  } else if (frequency === 'monthly') {
    next.setUTCMonth(next.getUTCMonth() + 1);
  } else {
    next.setUTCFullYear(next.getUTCFullYear() + 1);
  }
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
