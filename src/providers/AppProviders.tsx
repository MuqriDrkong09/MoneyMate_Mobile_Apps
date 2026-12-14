import { QueryClientProvider } from '@tanstack/react-query';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { PaperProvider } from 'react-native-paper';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { createAppQueryClient } from '@/config/queryClient';
import { useAuthDeepLink, useAuthStore } from '@/features/auth';
import { darkTheme, lightTheme } from '@/theme';

interface AppProvidersProps {
  children: ReactNode;
}

function AuthBootstrap({ children }: { children: ReactNode }) {
  const initializeAuth = useAuthStore((state) => state.initialize);
  useAuthDeepLink();

  useEffect(() => {
    void initializeAuth();
  }, [initializeAuth]);

  return children;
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
            <AuthBootstrap>{children}</AuthBootstrap>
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
