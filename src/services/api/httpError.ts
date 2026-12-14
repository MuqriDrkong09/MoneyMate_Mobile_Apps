import { AppError, getErrorMessage } from '@/utils/errors';

/** Normalize API/service failures into a consistent AppError. */
export function mapServiceError(error: unknown, fallback: string): AppError {
  return new AppError(getErrorMessage(error, fallback));
}
