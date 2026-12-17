import { getMyProfile, updateMyProfile } from '@/services/supabase/profileRepository';
import { AppError } from '@/utils/errors';

interface QueryResult {
  data: unknown;
  error: unknown;
}

interface Call {
  method: string;
  args: unknown[];
}

const mockFrom = jest.fn();

jest.mock('@/services/supabase/client', () => ({
  supabase: { from: (...args: unknown[]) => mockFrom(...args) },
}));

/** Chainable stand-in for the Supabase query builder that records calls and resolves to `result`. */
function useResult(data: unknown, error: unknown = null): Call[] {
  const calls: Call[] = [];
  const result: QueryResult = { data, error };
  const builder: Record<string, unknown> = {};

  for (const method of ['select', 'eq', 'update']) {
    builder[method] = (...args: unknown[]) => {
      calls.push({ method, args });
      return builder;
    };
  }
  builder.single = () => {
    calls.push({ method: 'single', args: [] });
    return Promise.resolve(result);
  };
  builder.maybeSingle = () => {
    calls.push({ method: 'maybeSingle', args: [] });
    return Promise.resolve(result);
  };

  mockFrom.mockReturnValue(builder);
  return calls;
}

function callsOf(calls: Call[], method: string): Call[] {
  return calls.filter((call) => call.method === method);
}

const PROFILE_COLUMNS = ['id', 'full_name', 'currency', 'created_at', 'updated_at'];

function columnsOf(call: Call): string[] {
  return (call.args[0] as string).split(',').map((column) => column.trim());
}

const profile = {
  id: 'user-1',
  full_name: 'Sam Lee',
  currency: 'MYR',
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-02T00:00:00Z',
};

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    return error as AppError;
  }
  throw new Error('Expected the promise to reject');
}

describe('profileRepository', () => {
  beforeEach(() => {
    mockFrom.mockReset();
  });

  describe('getMyProfile', () => {
    it('loads the profile for the user id', async () => {
      const calls = useResult(profile);

      const result = await getMyProfile('user-1');

      expect(mockFrom).toHaveBeenCalledWith('profiles');
      expect(callsOf(calls, 'eq')).toEqual([{ method: 'eq', args: ['id', 'user-1'] }]);
      expect(callsOf(calls, 'maybeSingle')).toHaveLength(1);
      expect(result).toBe(profile);
    });

    it('selects only the profile columns', async () => {
      const calls = useResult(profile);

      await getMyProfile('user-1');

      expect(columnsOf(callsOf(calls, 'select')[0])).toEqual(PROFILE_COLUMNS);
    });

    it('returns a profile without a full name', async () => {
      const unnamed = { ...profile, full_name: null };
      useResult(unnamed);

      await expect(getMyProfile('user-1')).resolves.toEqual(unnamed);
    });

    it('throws PROFILE_NOT_FOUND when there is no row', async () => {
      useResult(null);

      const error = await rejection(getMyProfile('user-1'));

      expect(error).toBeInstanceOf(AppError);
      expect(error.message).toBe('Profile not found.');
      expect(error.code).toBe('PROFILE_NOT_FOUND');
    });

    it('throws a mapped error when the query fails', async () => {
      useResult(null, { code: '42501', message: 'permission denied' });

      const error = await rejection(getMyProfile('user-1'));

      expect(error).toBeInstanceOf(AppError);
      expect(error.code).toBe('DB_FORBIDDEN');
    });

    it('maps an expired session error', async () => {
      useResult(null, { code: 'PGRST301', message: 'JWT expired' });

      const error = await rejection(getMyProfile('user-1'));

      expect(error.code).toBe('DB_UNAUTHORIZED');
    });

    it('throws the load fallback message for an unknown error', async () => {
      useResult(null, { message: 'boom' });

      const error = await rejection(getMyProfile('user-1'));

      expect(error.message).toBe('Unable to load profile.');
    });

    it('reports the database error instead of "not found" when both apply', async () => {
      useResult(null, { message: 'boom' });

      const error = await rejection(getMyProfile('user-1'));

      expect(error.code).not.toBe('PROFILE_NOT_FOUND');
    });
  });

  describe('updateMyProfile', () => {
    it('updates the profile with the given fields and returns it', async () => {
      const updated = { ...profile, full_name: 'Sam Tan' };
      const calls = useResult(updated);

      const result = await updateMyProfile('user-1', { full_name: 'Sam Tan' });

      expect(mockFrom).toHaveBeenCalledWith('profiles');
      expect(callsOf(calls, 'update')).toEqual([
        { method: 'update', args: [{ full_name: 'Sam Tan' }] },
      ]);
      expect(callsOf(calls, 'eq')).toEqual([{ method: 'eq', args: ['id', 'user-1'] }]);
      expect(callsOf(calls, 'single')).toHaveLength(1);
      expect(result).toBe(updated);
    });

    it('updates only the fields it was given', async () => {
      const calls = useResult(profile);

      await updateMyProfile('user-1', { currency: 'USD' });

      expect(callsOf(calls, 'update')[0].args[0]).toEqual({ currency: 'USD' });
    });

    it('can update the name and currency together', async () => {
      const input = { full_name: 'Sam Tan', currency: 'USD' };
      const calls = useResult(profile);

      await updateMyProfile('user-1', input);

      expect(callsOf(calls, 'update')[0].args[0]).toEqual(input);
    });

    it('can clear the full name', async () => {
      const calls = useResult({ ...profile, full_name: null });

      const result = await updateMyProfile('user-1', { full_name: null });

      expect(callsOf(calls, 'update')[0].args[0]).toEqual({ full_name: null });
      expect(result.full_name).toBeNull();
    });

    it('scopes the update to the user and returns the profile columns', async () => {
      const calls = useResult(profile);

      await updateMyProfile('user-1', { currency: 'USD' });

      expect(columnsOf(callsOf(calls, 'select')[0])).toEqual(PROFILE_COLUMNS);
      expect(calls.map((call) => call.method)).toEqual(['update', 'eq', 'select', 'single']);
    });

    it('throws a mapped error when the update fails', async () => {
      useResult(null, { code: '23514', message: 'check constraint violated' });

      const error = await rejection(updateMyProfile('user-1', { currency: 'XXX' }));

      expect(error).toBeInstanceOf(AppError);
      expect(error.code).toBe('DB_CHECK');
    });

    it('throws the update fallback message for an unknown error', async () => {
      useResult(null, { message: 'boom' });

      const error = await rejection(updateMyProfile('user-1', { currency: 'USD' }));

      expect(error.message).toBe('Unable to update profile.');
    });

    it('throws the mapped error when the single row is missing', async () => {
      useResult(null, {
        code: 'PGRST116',
        message: 'JSON object requested, multiple (or no) rows',
      });

      const error = await rejection(updateMyProfile('user-1', { currency: 'USD' }));

      expect(error.code).toBe('DB_NOT_FOUND');
    });
  });
});
