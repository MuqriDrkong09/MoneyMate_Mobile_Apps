import NetInfo from '@react-native-community/netinfo';
import { Platform } from 'react-native';

import { getErrorMessage } from '@/utils/errors';

export async function isDeviceOnline(): Promise<boolean> {
  if (Platform.OS === 'web') {
    return typeof navigator === 'undefined' ? true : navigator.onLine;
  }

  const state = await NetInfo.fetch();
  if (state.isConnected === false || state.isInternetReachable === false) {
    return false;
  }
  return true;
}

export function isLikelyOfflineError(error: unknown): boolean {
  const message = getErrorMessage(error, '').toLowerCase();
  return (
    message.includes('network') ||
    message.includes('failed to fetch') ||
    message.includes('network request failed') ||
    message.includes('offline') ||
    message.includes('internet connection')
  );
}
