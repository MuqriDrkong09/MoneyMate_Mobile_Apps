import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { authStorage } from '@/services/storage/secureStorage';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => 'secure-token'),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

const SECURE_STORE_LIMIT = 2048;

describe('authStorage on a phone', () => {
  const originalOs = Platform.OS;

  beforeEach(async () => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });
    await AsyncStorage.clear();
    jest.mocked(SecureStore.getItemAsync).mockReset().mockResolvedValue('secure-token');
    jest.mocked(SecureStore.setItemAsync).mockReset().mockResolvedValue(undefined);
    jest.mocked(SecureStore.deleteItemAsync).mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOs });
  });

  it('reads a value stored in SecureStore', async () => {
    await expect(authStorage.getItem('session')).resolves.toBe('secure-token');

    expect(SecureStore.getItemAsync).toHaveBeenCalledWith('session');
  });

  it('falls back to AsyncStorage when SecureStore has no value', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce(null);
    await AsyncStorage.setItem('session', 'async-token');

    await expect(authStorage.getItem('session')).resolves.toBe('async-token');
  });

  it('returns an empty SecureStore value without checking AsyncStorage', async () => {
    jest.mocked(SecureStore.getItemAsync).mockResolvedValueOnce('');
    await AsyncStorage.setItem('session', 'async-token');

    await expect(authStorage.getItem('session')).resolves.toBe('');
  });

  it('stores a value at the SecureStore limit and clears any AsyncStorage copy', async () => {
    const value = 'x'.repeat(SECURE_STORE_LIMIT);
    await AsyncStorage.setItem('session', 'old-overflow');

    await authStorage.setItem('session', value);

    await expect(AsyncStorage.getItem('session')).resolves.toBeNull();
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('session', value);
    expect(SecureStore.deleteItemAsync).not.toHaveBeenCalled();
  });

  it('stores an oversized value in AsyncStorage and removes the SecureStore copy', async () => {
    const value = 'x'.repeat(SECURE_STORE_LIMIT + 1);

    await authStorage.setItem('session', value);

    await expect(AsyncStorage.getItem('session')).resolves.toBe(value);
    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('session');
    expect(SecureStore.setItemAsync).not.toHaveBeenCalled();
  });

  it('still stores an oversized value when deleting the SecureStore copy fails', async () => {
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('missing'));
    const value = 'x'.repeat(SECURE_STORE_LIMIT + 1);

    await expect(authStorage.setItem('session', value)).resolves.toBeUndefined();

    await expect(AsyncStorage.getItem('session')).resolves.toBe(value);
  });

  it('still stores a short value when clearing AsyncStorage fails', async () => {
    jest.spyOn(AsyncStorage, 'removeItem').mockRejectedValueOnce(new Error('disk'));

    await expect(authStorage.setItem('session', 'short-token')).resolves.toBeUndefined();

    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('session', 'short-token');
  });

  it('removes the value from both stores', async () => {
    await AsyncStorage.setItem('session', 'async-token');

    await authStorage.removeItem('session');

    expect(SecureStore.deleteItemAsync).toHaveBeenCalledWith('session');
    await expect(AsyncStorage.getItem('session')).resolves.toBeNull();
  });

  it('finishes removal when either store throws', async () => {
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('secure'));
    jest.spyOn(AsyncStorage, 'removeItem').mockRejectedValueOnce(new Error('disk'));

    await expect(authStorage.removeItem('session')).resolves.toBeUndefined();
  });
});
