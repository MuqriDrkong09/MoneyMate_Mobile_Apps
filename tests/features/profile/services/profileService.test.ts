const mockFinanceConfig = { live: false };
const mockGetMyProfile = jest.fn();
const mockUpdateMyProfile = jest.fn();

jest.mock('@/features/finance/config', () => ({
  get USE_LIVE_FINANCE_DATA() {
    return mockFinanceConfig.live;
  },
}));

jest.mock('@/services/supabase/profileRepository', () => ({
  getMyProfile: (userId: string) => mockGetMyProfile(userId),
  updateMyProfile: (userId: string, input: unknown) => mockUpdateMyProfile(userId, input),
}));

import {
  getProfile,
  profileQueryKeys,
  updateProfile,
} from '@/features/profile/services/profileService';
import type { Profile } from '@/types/database';
import { AppError } from '@/utils/errors';

const profile: Profile = {
  id: 'user-1',
  full_name: 'Ahmad',
  currency: 'MYR',
  created_at: '2026-12-18T03:04:05.000Z',
  updated_at: '2026-12-18T03:04:05.000Z',
};

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    return error as AppError;
  }
  throw new Error('Expected the promise to reject');
}

describe('profileService', () => {
  beforeEach(() => {
    mockFinanceConfig.live = false;
    mockGetMyProfile.mockReset();
    mockUpdateMyProfile.mockReset();
  });

  describe('profileQueryKeys', () => {
    it('builds a stable list key and a fresh detail key', () => {
      expect(profileQueryKeys.all).toEqual(['profile']);
      expect(profileQueryKeys.all).toBe(profileQueryKeys.all);

      const first = profileQueryKeys.detail('user-1');
      const second = profileQueryKeys.detail('user-1');

      expect(first).toEqual(['profile', 'user-1']);
      expect(second).toEqual(first);
      expect(second).not.toBe(first);
      expect(profileQueryKeys.detail('')).toEqual(['profile', '']);
    });
  });

  describe('getProfile', () => {
    it('returns null without calling Supabase when live data is off', async () => {
      await expect(getProfile('user-1')).resolves.toBeNull();
      expect(mockGetMyProfile).not.toHaveBeenCalled();
    });

    it('returns the live profile, including a null row', async () => {
      mockFinanceConfig.live = true;
      mockGetMyProfile.mockResolvedValueOnce(profile);

      await expect(getProfile('user-1')).resolves.toBe(profile);
      expect(mockGetMyProfile).toHaveBeenCalledWith('user-1');

      mockGetMyProfile.mockResolvedValueOnce(null);
      await expect(getProfile('')).resolves.toBeNull();
      expect(mockGetMyProfile).toHaveBeenCalledWith('');
    });

    it('preserves an AppError from the profile read', async () => {
      mockFinanceConfig.live = true;
      const appError = new AppError('Session expired.', 'DB_UNAUTHORIZED');
      mockGetMyProfile.mockRejectedValueOnce(appError);

      await expect(getProfile('user-1')).rejects.toBe(appError);
    });

    it('keeps a useful error message and replaces a blank one', async () => {
      mockFinanceConfig.live = true;
      mockGetMyProfile.mockRejectedValueOnce(new Error('database unavailable'));

      const useful = await rejection(getProfile('user-1'));
      expect(useful).toBeInstanceOf(AppError);
      expect(useful.message).toBe('database unavailable');
      expect(useful.code).toBeUndefined();

      mockGetMyProfile.mockRejectedValueOnce(new Error('   '));
      const blank = await rejection(getProfile('user-1'));
      expect(blank.message).toBe('Unable to load profile.');
    });
  });

  describe('updateProfile', () => {
    it('updates the profile even when live reads are off', async () => {
      mockUpdateMyProfile.mockResolvedValue(profile);
      const input = { full_name: null, currency: 'MYR' };

      await expect(updateProfile('user-1', input)).resolves.toBe(profile);
      expect(mockUpdateMyProfile).toHaveBeenCalledWith('user-1', input);

      await updateProfile('', { full_name: 'Ahmad' });
      expect(mockUpdateMyProfile).toHaveBeenCalledWith('', { full_name: 'Ahmad' });
    });

    it('preserves an AppError from the profile update', async () => {
      const appError = new AppError('Forbidden.', 'DB_FORBIDDEN');
      mockUpdateMyProfile.mockRejectedValueOnce(appError);

      await expect(updateProfile('user-1', { currency: 'MYR' })).rejects.toBe(appError);
    });

    it('keeps a useful error message and replaces a blank one', async () => {
      mockUpdateMyProfile.mockRejectedValueOnce(new Error('database unavailable'));

      const useful = await rejection(updateProfile('user-1', { currency: 'MYR' }));
      expect(useful.message).toBe('database unavailable');

      mockUpdateMyProfile.mockRejectedValueOnce(new Error('   '));
      const blank = await rejection(updateProfile('user-1', { full_name: 'Ahmad' }));
      expect(blank).toBeInstanceOf(AppError);
      expect(blank.message).toBe('Unable to update profile.');
    });
  });
});
