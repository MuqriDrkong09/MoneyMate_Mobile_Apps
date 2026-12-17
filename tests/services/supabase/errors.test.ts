import { assertNoError, mapDatabaseError } from '@/services/supabase/errors';
import { AppError } from '@/utils/errors';

describe('mapDatabaseError', () => {
  it('always returns an AppError', () => {
    const error = mapDatabaseError({ message: 'boom' }, 'fallback');

    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(Error);
  });

  describe('budget rules', () => {
    it('maps unique budget violations', () => {
      const error = mapDatabaseError(
        {
          code: '23505',
          message:
            'duplicate key value violates unique constraint "budgets_user_id_category_id_month_key"',
        },
        'fallback',
      );
      expect(error.code).toBe('BUDGET_DUPLICATE');
      expect(error.message).toMatch(/already exists/i);
    });

    it('matches the budgets constraint name case-insensitively', () => {
      const error = mapDatabaseError(
        { code: '23505', message: 'Duplicate key in BUDGETS_user_key' },
        'fallback',
      );

      expect(error.code).toBe('BUDGET_DUPLICATE');
      expect(error.message).toBe('A budget already exists for this category and month.');
    });

    it('keeps the generic unique error when the violation is not about budgets', () => {
      const error = mapDatabaseError(
        { code: '23505', message: 'duplicate key value violates unique constraint "accounts_key"' },
        'fallback',
      );

      expect(error.code).toBe('DB_UNIQUE');
      expect(error.message).toBe('A record with these details already exists.');
    });

    it('does not treat a budgets message as a duplicate without the unique-violation code', () => {
      const error = mapDatabaseError({ code: '23503', message: 'budgets row is referenced' }, 'f');

      expect(error.code).toBe('DB_FOREIGN_KEY');
    });

    it('maps budgets assigned to non-expense categories', () => {
      const error = mapDatabaseError(
        { message: 'Budgets can only be assigned to expense categories' },
        'fallback',
      );

      expect(error.code).toBe('BUDGET_CATEGORY_TYPE');
      expect(error.message).toBe('Budgets can only be assigned to expense categories.');
    });
  });

  describe('trigger messages', () => {
    it('maps category type mismatches from database triggers', () => {
      const error = mapDatabaseError(
        { message: 'Category type does not match transaction type' },
        'fallback',
      );
      expect(error.code).toBe('CATEGORY_TYPE_MISMATCH');
      expect(error.message).toBe('Category does not match transaction type.');
    });

    it('maps ownership errors to a forbidden error', () => {
      const error = mapDatabaseError(
        { message: 'Account does not belong to this user' },
        'fallback',
      );

      expect(error.code).toBe('DB_FORBIDDEN');
      expect(error.message).toBe('You can only use your own accounts and categories.');
    });

    it('lets a trigger message win over a generic error code', () => {
      const error = mapDatabaseError(
        { code: '23514', message: 'Category type does not match transaction type' },
        'fallback',
      );

      expect(error.code).toBe('CATEGORY_TYPE_MISMATCH');
    });

    it('lets the ownership message win over a generic error code', () => {
      const error = mapDatabaseError(
        { code: '23503', message: 'category does not belong to this user' },
        'fallback',
      );

      expect(error.message).toBe('You can only use your own accounts and categories.');
    });
  });

  describe('known error codes', () => {
    it.each([
      ['23505', 'DB_UNIQUE', 'A record with these details already exists.'],
      ['23503', 'DB_FOREIGN_KEY', 'That record is linked to something else and cannot be changed.'],
      ['23514', 'DB_CHECK', 'The values do not match the allowed rules.'],
      ['42501', 'DB_FORBIDDEN', 'You do not have permission to do that.'],
      ['PGRST116', 'DB_NOT_FOUND', 'Record not found.'],
      ['PGRST301', 'DB_UNAUTHORIZED', 'Your session has expired. Please sign in again.'],
    ])('maps code %s to %s', (code, appCode, message) => {
      const error = mapDatabaseError({ code, message: 'raw database text' }, 'fallback');

      expect(error.code).toBe(appCode);
      expect(error.message).toBe(message);
    });

    it('maps a known code even when there is no message', () => {
      const error = mapDatabaseError({ code: '42501' }, 'fallback');

      expect(error.code).toBe('DB_FORBIDDEN');
    });

    it('does not leak the raw database message to the user', () => {
      const error = mapDatabaseError(
        { code: '42501', message: 'permission denied for table secret_table' },
        'fallback',
      );

      expect(error.message).not.toContain('secret_table');
    });

    it('prefers a known code over a jwt message', () => {
      const error = mapDatabaseError({ code: '23514', message: 'jwt check failed' }, 'fallback');

      expect(error.code).toBe('DB_CHECK');
    });
  });

  describe('session errors without a code', () => {
    it.each([
      ['JWT expired'],
      ['invalid jwt provided'],
      ['User is not authenticated'],
      ['NOT AUTHENTICATED'],
    ])('maps "%s" to an unauthorized error', (message) => {
      const error = mapDatabaseError({ message }, 'fallback');

      expect(error.code).toBe('DB_UNAUTHORIZED');
      expect(error.message).toBe('Your session has expired. Please sign in again.');
    });
  });

  describe('fallback', () => {
    it('uses the fallback for unknown errors', () => {
      const error = mapDatabaseError({ message: 'something odd' }, 'Unable to save.');
      expect(error.message).toBe('Unable to save.');
    });

    it('keeps an unknown database code on the fallback error', () => {
      const error = mapDatabaseError({ code: '99999', message: 'odd' }, 'Unable to save.');

      expect(error.message).toBe('Unable to save.');
      expect(error.code).toBe('99999');
    });

    it('has no code when the database gave none', () => {
      const error = mapDatabaseError({ message: 'odd' }, 'Unable to save.');

      expect(error.code).toBeUndefined();
    });

    it('uses the fallback when the error is empty', () => {
      const error = mapDatabaseError({}, 'Unable to save.');

      expect(error.message).toBe('Unable to save.');
      expect(error.code).toBeUndefined();
    });

    it('treats a null message like a missing one', () => {
      const error = mapDatabaseError({ message: undefined, code: undefined }, 'Unable to save.');

      expect(error.message).toBe('Unable to save.');
    });

    it('ignores details and hint when choosing the message', () => {
      const error = mapDatabaseError(
        { message: 'odd', details: 'jwt expired', hint: 'not authenticated' },
        'Unable to save.',
      );

      expect(error.message).toBe('Unable to save.');
    });
  });
});

describe('assertNoError', () => {
  it('does nothing when there is no error', () => {
    expect(() => assertNoError(null, 'fallback')).not.toThrow();
  });

  it('returns nothing when there is no error', () => {
    expect(assertNoError(null, 'fallback')).toBeUndefined();
  });

  it('throws the mapped error when there is one', () => {
    let thrown: unknown;
    try {
      assertNoError({ code: '42501', message: 'permission denied' }, 'fallback');
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(AppError);
    expect((thrown as AppError).code).toBe('DB_FORBIDDEN');
  });

  it('throws the fallback message for an unknown error', () => {
    expect(() => assertNoError({ message: 'odd' }, 'Unable to save.')).toThrow('Unable to save.');
  });

  it('throws even when the error object is empty', () => {
    expect(() => assertNoError({}, 'Unable to save.')).toThrow('Unable to save.');
  });
});
