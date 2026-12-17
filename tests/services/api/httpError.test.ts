import { mapServiceError } from '@/services/api/httpError';
import { AppError } from '@/utils/errors';

describe('mapServiceError', () => {
  it('wraps an Error message in a new AppError', () => {
    const result = mapServiceError(new Error('Request failed'), 'Could not load data');

    expect(result).toBeInstanceOf(AppError);
    expect(result.name).toBe('AppError');
    expect(result.message).toBe('Request failed');
    expect(result.code).toBeUndefined();
  });

  it('copies an AppError message into a new error', () => {
    const original = new AppError('Already mapped', 'DB_UNIQUE');
    const result = mapServiceError(original, 'Could not load data');

    expect(result).not.toBe(original);
    expect(result.message).toBe('Already mapped');
    expect(result.code).toBeUndefined();
  });

  it('reads a string and a plain object message', () => {
    expect(mapServiceError('Network down', 'Could not load data').message).toBe('Network down');
    expect(mapServiceError({ message: '  Timed out  ' }, 'Could not load data').message).toBe(
      'Timed out',
    );
  });

  it('uses the fallback when the failure has no message', () => {
    expect(mapServiceError(null, 'Could not load data').message).toBe('Could not load data');
    expect(mapServiceError(new Error('   '), 'Could not load data').message).toBe(
      'Could not load data',
    );
    expect(mapServiceError({ message: '' }, 'Could not load data').message).toBe(
      'Could not load data',
    );
  });
});
