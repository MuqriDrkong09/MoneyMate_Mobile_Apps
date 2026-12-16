import AsyncStorage from '@react-native-async-storage/async-storage';

import { authStorage } from '@/services/storage/secureStorage';

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  deleteItemAsync: jest.fn(async () => undefined),
}));

jest.mock('react-native', () => ({
  Platform: { OS: 'web' },
}));

describe('authStorage', () => {
  beforeEach(async () => {
    await AsyncStorage.clear();
  });

  it('stores and reads values on web via AsyncStorage', async () => {
    await authStorage.setItem('session', 'token-value');
    await expect(authStorage.getItem('session')).resolves.toBe('token-value');
    await authStorage.removeItem('session');
    await expect(authStorage.getItem('session')).resolves.toBeNull();
  });
});
