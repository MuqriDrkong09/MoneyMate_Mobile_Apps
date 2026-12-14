import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const SECURE_STORE_LIMIT = 2048;

/**
 * Auth session storage:
 * - Native: Expo SecureStore (falls back to AsyncStorage for oversized values)
 * - Web: AsyncStorage / localStorage via AsyncStorage
 */
export const authStorage = {
  async getItem(key: string): Promise<string | null> {
    if (Platform.OS === 'web') {
      return AsyncStorage.getItem(key);
    }

    const secureValue = await SecureStore.getItemAsync(key);
    if (secureValue !== null) {
      return secureValue;
    }

    return AsyncStorage.getItem(key);
  },

  async setItem(key: string, value: string): Promise<void> {
    if (Platform.OS === 'web') {
      await AsyncStorage.setItem(key, value);
      return;
    }

    if (value.length > SECURE_STORE_LIMIT) {
      await SecureStore.deleteItemAsync(key).catch(() => undefined);
      await AsyncStorage.setItem(key, value);
      return;
    }

    await AsyncStorage.removeItem(key).catch(() => undefined);
    await SecureStore.setItemAsync(key, value);
  },

  async removeItem(key: string): Promise<void> {
    if (Platform.OS === 'web') {
      await AsyncStorage.removeItem(key);
      return;
    }

    await Promise.all([
      SecureStore.deleteItemAsync(key).catch(() => undefined),
      AsyncStorage.removeItem(key).catch(() => undefined),
    ]);
  },
};
