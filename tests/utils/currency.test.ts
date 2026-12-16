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
});
