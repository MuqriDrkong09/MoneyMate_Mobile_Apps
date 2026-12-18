import { Platform } from 'react-native';

import { isDeviceOnline, isLikelyOfflineError } from '@/features/offline/network';
import { AppError } from '@/utils/errors';

const mockFetch = jest.fn();

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: {
    fetch: (...args: unknown[]) => mockFetch(...args),
  },
}));

let platformOs: typeof Platform.OS = 'ios';
const originalNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');

function setNavigator(value: unknown) {
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value,
  });
}

describe('network', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    platformOs = 'ios';
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => platformOs });
    mockFetch.mockReset();
  });

  afterEach(() => {
    if (originalNavigator) {
      Object.defineProperty(globalThis, 'navigator', originalNavigator);
      return;
    }
    delete (globalThis as { navigator?: unknown }).navigator;
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOs });
  });

  describe('isDeviceOnline', () => {
    it('returns true on the web when navigator is missing', async () => {
      platformOs = 'web';
      setNavigator(undefined);

      await expect(isDeviceOnline()).resolves.toBe(true);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it.each([
      [true, true],
      [false, false],
    ])('returns navigator.onLine %s on the web', async (onLine, expected) => {
      platformOs = 'web';
      setNavigator({ onLine });

      await expect(isDeviceOnline()).resolves.toBe(expected);
      expect(mockFetch).not.toHaveBeenCalled();
    });

    it.each([
      ['the device is disconnected', { isConnected: false, isInternetReachable: true }],
      ['the internet is unreachable', { isConnected: true, isInternetReachable: false }],
      ['both checks fail', { isConnected: false, isInternetReachable: false }],
      [
        'reachability is unknown but the device is disconnected',
        { isConnected: false, isInternetReachable: null },
      ],
    ])('returns false when %s', async (_label, state) => {
      mockFetch.mockResolvedValue(state);

      await expect(isDeviceOnline()).resolves.toBe(false);
      expect(mockFetch).toHaveBeenCalledWith();
    });

    it.each([
      ['connected', { isConnected: true, isInternetReachable: true }],
      ['reachability is unknown', { isConnected: true, isInternetReachable: null }],
      ['both states are unknown', { isConnected: null, isInternetReachable: null }],
      ['the state fields are missing', {}],
    ])('returns true when the device is %s', async (_label, state) => {
      platformOs = 'android';
      mockFetch.mockResolvedValue(state);

      await expect(isDeviceOnline()).resolves.toBe(true);
    });

    it('lets a network lookup failure reject', async () => {
      mockFetch.mockRejectedValue(new Error('netinfo failed'));

      await expect(isDeviceOnline()).rejects.toThrow('netinfo failed');
    });
  });

  describe('isLikelyOfflineError', () => {
    it.each([
      ['network', new AppError('Network down', 'OFFLINE')],
      ['failed to fetch', new Error('TypeError: Failed to fetch')],
      ['network request failed', 'Network request failed'],
      ['offline', { message: 'You are Offline' }],
      ['internet connection', { message: '  No internet connection  ' }],
    ])('matches a %s message', (_label, error) => {
      expect(isLikelyOfflineError(error)).toBe(true);
    });

    it.each([
      ['an unrelated error', new AppError('Unable to load dashboard.')],
      ['a blank error', new Error('   ')],
      ['a blank string', '   '],
      ['a blank object message', { message: '  ' }],
      ['a non-string message', { message: 404 }],
      ['null', null],
      ['undefined', undefined],
      ['a number', 0],
    ])('rejects %s', (_label, error) => {
      expect(isLikelyOfflineError(error)).toBe(false);
    });
  });
});
