export type SupportedCurrency = 'MYR';

const DEFAULT_CURRENCY: SupportedCurrency = 'MYR';

export function formatCurrency(
  amount: number,
  currency: SupportedCurrency = DEFAULT_CURRENCY,
  locale = 'ms-MY',
): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
