import { renderHook } from '@testing-library/react-native';

const mockUseQuery = jest.fn();
const mockGetProfile = jest.fn();
const mockAuthState: { user: { id: string } | null | undefined } = { user: { id: 'user-1' } };

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: unknown) => mockUseQuery(options),
}));

jest.mock('@/features/auth', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('@/features/profile/services/profileService', () => {
  const actual = jest.requireActual('@/features/profile/services/profileService');
  return {
    ...actual,
    getProfile: (userId: string) => mockGetProfile(userId),
  };
});

import { useProfile } from '@/features/profile/hooks/useProfile';
import { profileQueryKeys } from '@/features/profile/services/profileService';

const profile = { id: 'user-1', full_name: 'Ahmad', currency: 'MYR' };
const queryResult = {
  data: profile,
  isLoading: false,
  isError: false,
  error: null,
  refetch: jest.fn(),
};

type QueryOptions = {
  queryKey: readonly unknown[];
  queryFn: () => Promise<unknown>;
  enabled: boolean;
};

function lastQuery(): QueryOptions {
  return mockUseQuery.mock.lastCall?.[0] as QueryOptions;
}

describe('useProfile', () => {
  beforeEach(() => {
    mockAuthState.user = { id: 'user-1' };
    mockGetProfile.mockReset();
    mockGetProfile.mockResolvedValue(profile);
    mockUseQuery.mockReset();
    mockUseQuery.mockReturnValue(queryResult);
  });

  it('loads the signed-in profile', async () => {
    const hook = await renderHook(() => useProfile());

    expect(lastQuery()).toEqual(
      expect.objectContaining({
        enabled: true,
        queryKey: profileQueryKeys.detail('user-1'),
      }),
    );
    await expect(lastQuery().queryFn()).resolves.toBe(profile);
    expect(mockGetProfile).toHaveBeenCalledWith('user-1');
    expect(hook.result.current).toBe(queryResult);

    mockAuthState.user = { id: 'user-2' };
    mockGetProfile.mockResolvedValueOnce({ ...profile, id: 'user-2' });
    await hook.rerender(undefined);

    expect(lastQuery().enabled).toBe(true);
    expect(lastQuery().queryKey).toEqual(profileQueryKeys.detail('user-2'));
    await expect(lastQuery().queryFn()).resolves.toEqual({ ...profile, id: 'user-2' });
    expect(mockGetProfile).toHaveBeenCalledWith('user-2');
  });

  it.each([
    ['signed out', null, 'guest'],
    ['missing', undefined, 'guest'],
    ['blank', { id: '' }, ''],
  ])('does not fetch a profile for a %s user', async (_label, user, userId) => {
    mockAuthState.user = user;
    const hook = await renderHook(() => useProfile());

    expect(lastQuery().enabled).toBe(false);
    expect(lastQuery().queryKey).toEqual(profileQueryKeys.detail(userId));
    expect(hook.result.current).toBe(queryResult);

    await lastQuery().queryFn();
    expect(mockGetProfile).toHaveBeenCalledWith(userId);
  });
});
