import { resolveRouteParam } from '@/utils/routeParams';

describe('resolveRouteParam', () => {
  it('returns a non-empty string param', () => {
    expect(resolveRouteParam('abc')).toBe('abc');
  });

  it('returns the first entry from an array param', () => {
    expect(resolveRouteParam(['abc', 'def'])).toBe('abc');
  });

  it('returns undefined for missing or empty values', () => {
    expect(resolveRouteParam(undefined)).toBeUndefined();
    expect(resolveRouteParam('')).toBeUndefined();
    expect(resolveRouteParam([])).toBeUndefined();
    expect(resolveRouteParam([''])).toBeUndefined();
  });
});
