import { AppError, getErrorMessage, toAppError } from '@/utils/errors';

describe('errors utils', () => {
  it('reads Error messages', () => {
    expect(getErrorMessage(new Error('boom'))).toBe('boom');
  });

  it('falls back for unknown values', () => {
    expect(getErrorMessage(null, 'fallback')).toBe('fallback');
  });

  it('wraps unknown values as AppError', () => {
    const error = toAppError('failed');
    expect(error).toBeInstanceOf(AppError);
    expect(error.message).toBe('failed');
  });
});
