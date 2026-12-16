import { DEFAULT_CURRENCY, DEFAULT_LOCALE } from '@/constants/app';
import { formatCurrency, formatSignedCurrency } from '@/utils/currency';

describe('formatCurrency', () => {
  it('formats MYR amounts with two decimal places', () => {
    const formatted = formatCurrency(1250.5, 'MYR');

    expect(formatted).toContain('1,250.50');
    expect(formatted.includes('RM') || formatted.includes('MYR')).toBe(true);
  });

  it('formats zero correctly', () => {
    const formatted = formatCurrency(0, 'MYR');

    expect(formatted).toContain('0.00');
  });

  it('formats a negative amount as a debit', () => {
    const formatted = formatCurrency(-42.5, 'MYR', 'en-MY');

    expect(formatted).toContain('42.50');
    expect(formatted.includes('-') || formatted.includes('−') || formatted.includes('(')).toBe(
      true,
    );
  });

  it('uses the default currency and locale when none are given', () => {
    expect(formatCurrency(99.9)).toBe(formatCurrency(99.9, DEFAULT_CURRENCY, DEFAULT_LOCALE));
    expect(formatCurrency(99.9)).toContain('99.90');
  });

  it('uses the default locale when only a currency is given', () => {
    expect(formatCurrency(10, 'MYR')).toBe(formatCurrency(10, 'MYR', DEFAULT_LOCALE));
  });

  it('applies a custom locale to the grouping and decimal separators', () => {
    const formatted = formatCurrency(1234.5, 'MYR', 'de-DE');

    expect(formatted).toContain('1.234,50');
  });

  it('always shows exactly two decimal places', () => {
    expect(formatCurrency(5, 'MYR', 'en-MY')).toContain('5.00');
    expect(formatCurrency(5.1, 'MYR', 'en-MY')).toContain('5.10');
    expect(formatCurrency(5.129, 'MYR', 'en-MY')).toContain('5.13');
    expect(formatCurrency(5.124, 'MYR', 'en-MY')).toContain('5.12');
  });

  it('groups large amounts with thousands separators', () => {
    expect(formatCurrency(1234567.89, 'MYR', 'en-MY')).toContain('1,234,567.89');
  });
});

describe('formatSignedCurrency', () => {
  it('prefixes positive amounts with +', () => {
    const formatted = formatSignedCurrency(100, 'MYR');
    expect(formatted.startsWith('+')).toBe(true);
  });

  it('prefixes negative amounts with -', () => {
    const formatted = formatSignedCurrency(-100, 'MYR');
    expect(formatted.startsWith('-')).toBe(true);
  });

  it('does not add a sign to zero', () => {
    const formatted = formatSignedCurrency(0, 'MYR');
    expect(formatted.startsWith('+')).toBe(false);
    expect(formatted.startsWith('-')).toBe(false);
  });

  it('formats the absolute amount after the sign', () => {
    expect(formatSignedCurrency(250.5, 'MYR', 'en-MY')).toBe(
      `+${formatCurrency(250.5, 'MYR', 'en-MY')}`,
    );
    expect(formatSignedCurrency(-250.5, 'MYR', 'en-MY')).toBe(
      `-${formatCurrency(250.5, 'MYR', 'en-MY')}`,
    );
  });

  it('uses the default currency and locale when none are given', () => {
    expect(formatSignedCurrency(42)).toBe(
      formatSignedCurrency(42, DEFAULT_CURRENCY, DEFAULT_LOCALE),
    );
    expect(formatSignedCurrency(-42)).toBe(
      formatSignedCurrency(-42, DEFAULT_CURRENCY, DEFAULT_LOCALE),
    );
    expect(formatSignedCurrency(0)).toBe(formatCurrency(0));
  });

  it('applies a custom locale to the signed amount', () => {
    expect(formatSignedCurrency(1234.5, 'MYR', 'de-DE')).toContain('+');
    expect(formatSignedCurrency(1234.5, 'MYR', 'de-DE')).toContain('1.234,50');
  });
});
