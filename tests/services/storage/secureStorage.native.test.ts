import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { authStorage } from '@/services/storage/secureStorage';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => 'secure-token'),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

describe('authStorage on a phone', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => 'ios' });
    jest.mocked(SecureStore.setItemAsync).mockClear();
    jest.mocked(SecureStore.getItemAsync).mockClear();
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOs });
  });

  it('reads and writes short session values with SecureStore', async () => {
    await expect(authStorage.getItem('session')).resolves.toBe('secure-token');
    await authStorage.setItem('session', 'short-token');

    expect(SecureStore.getItemAsync).toHaveBeenCalledWith('session');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('session', 'short-token');
  });
});
