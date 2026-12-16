import { AppError } from '@/utils/errors';

interface PostgrestLikeError {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
}

const CODE_MESSAGES: Record<string, { message: string; code: string }> = {
  '23505': { message: 'A record with these details already exists.', code: 'DB_UNIQUE' },
  '23503': {
    message: 'That record is linked to something else and cannot be changed.',
    code: 'DB_FOREIGN_KEY',
  },
  '23514': { message: 'The values do not match the allowed rules.', code: 'DB_CHECK' },
  '42501': { message: 'You do not have permission to do that.', code: 'DB_FORBIDDEN' },
  PGRST116: { message: 'Record not found.', code: 'DB_NOT_FOUND' },
  PGRST301: { message: 'Your session has expired. Please sign in again.', code: 'DB_UNAUTHORIZED' },
};

export function mapDatabaseError(error: PostgrestLikeError, fallback: string): AppError {
  const known = error.code ? CODE_MESSAGES[error.code] : undefined;
  const message = (error.message ?? '').toLowerCase();

  if (known?.code === 'DB_UNIQUE' && message.includes('budgets')) {
    return new AppError('A budget already exists for this category and month.', 'BUDGET_DUPLICATE');
  }

  if (message.includes('category type does not match')) {
    return new AppError('Category does not match transaction type.', 'CATEGORY_TYPE_MISMATCH');
  }

  if (message.includes('budgets can only be assigned')) {
    return new AppError(
      'Budgets can only be assigned to expense categories.',
      'BUDGET_CATEGORY_TYPE',
    );
  }

  if (message.includes('does not belong to this user')) {
    return new AppError('You can only use your own accounts and categories.', 'DB_FORBIDDEN');
  }

  if (known) {
    return new AppError(known.message, known.code);
  }

  if (message.includes('jwt') || message.includes('not authenticated')) {
    return new AppError('Your session has expired. Please sign in again.', 'DB_UNAUTHORIZED');
  }

  return new AppError(fallback, error.code);
}

export function assertNoError(error: PostgrestLikeError | null, fallback: string) {
  if (error) {
    throw mapDatabaseError(error, fallback);
  }
}
