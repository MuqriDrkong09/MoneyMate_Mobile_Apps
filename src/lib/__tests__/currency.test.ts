import { formatCurrency } from '@/src/lib/currency';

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
