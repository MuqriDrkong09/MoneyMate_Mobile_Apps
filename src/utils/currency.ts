import { DEFAULT_CURRENCY, DEFAULT_LOCALE } from '@/constants/app';
import type { SupportedCurrency } from '@/types/currency';

export function formatCurrency(
  amount: number,
  currency: SupportedCurrency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/** Formats a signed money value, always showing `+` for positive amounts. */
export function formatSignedCurrency(
  amount: number,
  currency: SupportedCurrency = DEFAULT_CURRENCY,
  locale = DEFAULT_LOCALE,
): string {
  const absolute = formatCurrency(Math.abs(amount), currency, locale);
  if (amount > 0) {
    return `+${absolute}`;
  }
  if (amount < 0) {
    return `-${absolute}`;
  }
  return absolute;
}
