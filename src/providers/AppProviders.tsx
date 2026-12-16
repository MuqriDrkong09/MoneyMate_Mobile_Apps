import { QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import NetInfo from '@react-native-community/netinfo';

import { createAppQueryClient } from '@/config/queryClient';
import { useAuthDeepLink, useAuthStore } from '@/features/auth';
import {
  deliverMyNotifications,
  registerPushToken,
} from '@/features/notifications/services/notificationService';
import { flushPendingMutations, refreshSyncStatus } from '@/features/offline/syncEngine';
import { profileQueryKeys } from '@/features/profile';
import { darkTheme, lightTheme } from '@/theme';

interface AppProvidersProps {
  children: ReactNode;
}

function AuthBootstrap({
  children,
  queryClient,
}: {
  children: ReactNode;
  queryClient: ReturnType<typeof createAppQueryClient>;
}) {
  const initializeAuth = useAuthStore((state) => state.initialize);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  useAuthDeepLink();

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  useEffect(() => {
    if (!userId) {
      queryClient.removeQueries({ queryKey: profileQueryKeys.all });
      queryClient.removeQueries({ queryKey: ['transactions'] });
      queryClient.removeQueries({ queryKey: ['budgets'] });
      queryClient.removeQueries({ queryKey: ['dashboard'] });
      queryClient.removeQueries({ queryKey: ['analytics'] });
      queryClient.removeQueries({ queryKey: ['categories'] });
    }
  }, [queryClient, userId]);

  return (
    <>
      <FinanceSync userId={userId} />
      {children}
    </>
  );
}

function FinanceSync({ userId }: { userId: string | null }) {
  useEffect(() => {
    if (!userId) {
      return;
    }

    const sync = () => {
      void flushPendingMutations(userId).then(() => {
        void deliverMyNotifications().catch((error: unknown) => {
          console.warn('Unable to deliver notifications.', error);
        });
        void registerPushToken(userId);
      });
    };

    sync();
    const unsubscribe = NetInfo.addEventListener((state) => {
      if (state.isConnected === false) {
        void refreshSyncStatus(userId);
        return;
      }
      sync();
    });

    return () => unsubscribe();
  }, [userId]);

  return null;
}

export function AppProviders({ children }: AppProvidersProps) {
  const colorScheme = useColorScheme();
  const [queryClient] = useState(() => createAppQueryClient());

  const paperTheme = useMemo(
    () => (colorScheme === 'dark' ? darkTheme : lightTheme),
    [colorScheme],
  );

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <PaperProvider theme={paperTheme}>
            <AuthBootstrap queryClient={queryClient}>{children}</AuthBootstrap>
          </PaperProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
