import { mapDatabaseError } from '@/services/supabase/errors';

describe('mapDatabaseError', () => {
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

  it('maps category type mismatches from database triggers', () => {
    const error = mapDatabaseError(
      { message: 'Category type does not match transaction type' },
      'fallback',
    );
    expect(error.code).toBe('CATEGORY_TYPE_MISMATCH');
  });

  it('maps permission errors', () => {
    const error = mapDatabaseError({ code: '42501', message: 'permission denied' }, 'fallback');
    expect(error.code).toBe('DB_FORBIDDEN');
  });

  it('uses the fallback for unknown errors', () => {
    const error = mapDatabaseError({ message: 'something odd' }, 'Unable to save.');
    expect(error.message).toBe('Unable to save.');
  });
});
