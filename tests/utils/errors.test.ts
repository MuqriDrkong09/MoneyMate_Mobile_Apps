import { AppError, getErrorMessage, toAppError } from '@/utils/errors';

describe('AppError', () => {
  it('is an Error with a name, a message, and an optional code', () => {
    const error = new AppError('Not allowed', 'DB_FORBIDDEN');

    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AppError);
    expect(error.name).toBe('AppError');
    expect(error.message).toBe('Not allowed');
    expect(error.code).toBe('DB_FORBIDDEN');
  });

  it('leaves the code undefined when none is given', () => {
    expect(new AppError('Plain').code).toBeUndefined();
  });
});

describe('getErrorMessage', () => {
  it('reads Error messages', () => {
    expect(getErrorMessage(new Error('boom'))).toBe('boom');
  });

  it('reads the message of an AppError', () => {
    expect(getErrorMessage(new AppError('Budget exists', 'BUDGET_DUPLICATE'), 'fallback')).toBe(
      'Budget exists',
    );
  });

  it('reads a subclass of Error', () => {
    expect(getErrorMessage(new TypeError('bad type'), 'fallback')).toBe('bad type');
  });

  it('falls back when an Error has a blank message', () => {
    expect(getErrorMessage(new Error(''), 'fallback')).toBe('fallback');
    expect(getErrorMessage(new Error('   '), 'fallback')).toBe('fallback');
  });

  it('reads a non-empty string', () => {
    expect(getErrorMessage('Something broke', 'fallback')).toBe('Something broke');
  });

  it('falls back when a string is blank', () => {
    expect(getErrorMessage('', 'fallback')).toBe('fallback');
    expect(getErrorMessage('   ', 'fallback')).toBe('fallback');
  });

  it('reads and trims the message of a plain object', () => {
    expect(getErrorMessage({ message: '  Network request failed  ' }, 'fallback')).toBe(
      'Network request failed',
    );
  });

  it('falls back when a plain object message is blank or not a string', () => {
    expect(getErrorMessage({ message: '   ' }, 'fallback')).toBe('fallback');
    expect(getErrorMessage({ message: 42 }, 'fallback')).toBe('fallback');
    expect(getErrorMessage({ message: null }, 'fallback')).toBe('fallback');
    expect(getErrorMessage({ code: 'X' }, 'fallback')).toBe('fallback');
  });

  it('falls back for unknown values', () => {
    expect(getErrorMessage(null, 'fallback')).toBe('fallback');
    expect(getErrorMessage(undefined, 'fallback')).toBe('fallback');
    expect(getErrorMessage(404, 'fallback')).toBe('fallback');
    expect(getErrorMessage(true, 'fallback')).toBe('fallback');
    expect(getErrorMessage([], 'fallback')).toBe('fallback');
  });

  it('uses the default fallback when none is given', () => {
    expect(getErrorMessage(null)).toBe('Something went wrong');
    expect(getErrorMessage({})).toBe('Something went wrong');
  });
});

describe('toAppError', () => {
  it('returns the same AppError without wrapping it', () => {
    const original = new AppError('Already mapped', 'DB_UNIQUE');
    const result = toAppError(original, 'fallback');

    expect(result).toBe(original);
    expect(result.code).toBe('DB_UNIQUE');
  });

  it('wraps an Error and keeps its message', () => {
    const result = toAppError(new Error('boom'), 'fallback');

    expect(result).toBeInstanceOf(AppError);
    expect(result.message).toBe('boom');
    expect(result.code).toBeUndefined();
  });

  it('wraps unknown values as AppError', () => {
    const error = toAppError('failed');
    expect(error).toBeInstanceOf(AppError);
    expect(error.message).toBe('failed');
  });

  it('wraps an object message', () => {
    expect(toAppError({ message: 'Server unavailable' }).message).toBe('Server unavailable');
  });

  it('uses the fallback message when nothing readable is found', () => {
    expect(toAppError(null, 'Unable to load.').message).toBe('Unable to load.');
    expect(toAppError(undefined).message).toBe('Something went wrong');
  });
});
