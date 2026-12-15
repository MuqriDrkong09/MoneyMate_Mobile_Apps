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
});

