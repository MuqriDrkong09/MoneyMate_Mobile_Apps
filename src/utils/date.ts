const DAY_MS = 24 * 60 * 60 * 1000;

/** Calendar date parts in local time. */
export function getLocalDateParts(date: Date = new Date()) {
  return {
    year: date.getFullYear(),
    month: date.getMonth(),
    day: date.getDate(),
  };
}

/** Start of local calendar month (00:00:00.000). */
export function startOfMonth(date: Date = new Date()): Date {
  const { year, month } = getLocalDateParts(date);
  return new Date(year, month, 1, 0, 0, 0, 0);
}

/** End of local calendar month (23:59:59.999). */
export function endOfMonth(date: Date = new Date()): Date {
  const { year, month } = getLocalDateParts(date);
  return new Date(year, month + 1, 0, 23, 59, 59, 999);
}

/** Previous calendar month, same day-of-month clamped. */
export function addMonths(date: Date, delta: number): Date {
  const { year, month, day } = getLocalDateParts(date);
  const next = new Date(year, month + delta, 1, 12, 0, 0, 0);
  const lastDay = endOfMonth(next).getDate();
  next.setDate(Math.min(day, lastDay));
  return next;
}

/** Month key used for budgets and query cache: `YYYY-MM`. */
export function toMonthKey(date: Date = new Date()): string {
  const { year, month } = getLocalDateParts(date);
  return `${year}-${String(month + 1).padStart(2, '0')}`;
}

export function parseMonthKey(monthKey: string): Date {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) {
    throw new Error(`Invalid month key: ${monthKey}`);
  }
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  return new Date(year, monthIndex, 1, 12, 0, 0, 0);
}

export function isWithinRange(isoDate: string, start: Date, end: Date): boolean {
  const time = new Date(isoDate).getTime();
  if (Number.isNaN(time)) {
    return false;
  }
  return time >= start.getTime() && time <= end.getTime();
}

export function startOfDay(date: Date = new Date()): Date {
  const { year, month, day } = getLocalDateParts(date);
  return new Date(year, month, day, 0, 0, 0, 0);
}

/** Relative label for transaction lists (local calendar). */
export function formatRelativeDate(isoDate: string, now: Date = new Date()): string {
  const target = startOfDay(new Date(isoDate));
  const today = startOfDay(now);
  const diffDays = Math.round((today.getTime() - target.getTime()) / DAY_MS);

  if (diffDays === 0) {
    return 'Today';
  }
  if (diffDays === 1) {
    return 'Yesterday';
  }
  if (diffDays > 1 && diffDays < 7) {
    return target.toLocaleDateString(undefined, { weekday: 'short' });
  }

  return target.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

export function formatMonthLabel(date: Date = new Date()): string {
  return date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
}

/** Calendar date as `YYYY-MM-DD` in local time. */
export function toDateOnlyString(date: Date = new Date()): string {
  const { year, month, day } = getLocalDateParts(date);
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/** Parse `YYYY-MM-DD` as local noon (stable across DST). */
export function parseDateOnlyString(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error(`Invalid date: ${value}`);
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
}

/** Display label for a `YYYY-MM-DD` value. */
export function formatDateOnlyLabel(value: string): string {
  try {
    return parseDateOnlyString(value).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return value;
  }
}

export function shiftDateOnlyString(days: number, from: Date = new Date()): string {
  const date = startOfDay(from);
  date.setDate(date.getDate() + days);
  return toDateOnlyString(date);
}

/** ISO timestamp at local noon for stable mock fixtures. */
export function localNoonIso(daysFromToday: number, now: Date = new Date()): string {
  const date = startOfDay(now);
  date.setDate(date.getDate() + daysFromToday);
  date.setHours(12, 0, 0, 0);
  return date.toISOString();
}
