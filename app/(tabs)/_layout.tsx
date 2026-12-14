import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Link, Redirect, Tabs } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';

import { LoadingState } from '@/components/common';
import { AUTH_REDIRECT } from '@/constants/app';
import { navigationColors } from '@/constants/navigationColors';
import { env } from '@/config/env';
import { useAuth } from '@/features/auth';
import { useColorScheme } from '@/hooks/useColorScheme';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const { isAuthenticated, isInitialized, isLoading } = useAuth();

  if (!isInitialized || isLoading) {
    return <LoadingState />;
  }

  if (env.isSupabaseConfigured && !isAuthenticated) {
    return <Redirect href={AUTH_REDIRECT.signedOut} />;
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: navigationColors[colorScheme].tint,
        headerShown: true,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="home-outline" color={String(color)} size={size} />
          ),
          headerRight: () => (
            <Link href="/modal" asChild>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="About MoneyMate"
                style={styles.headerButton}
              >
                {({ pressed }) => (
                  <MaterialCommunityIcons
                    name="information-outline"
                    size={24}
                    color={navigationColors[colorScheme].text}
                    style={pressed ? styles.iconPressed : styles.icon}
                  />
                )}
              </Pressable>
            </Link>
          ),
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Transactions',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="swap-horizontal" color={String(color)} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="budgets"
        options={{
          title: 'Budgets',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="wallet-outline" color={String(color)} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="more"
        options={{
          title: 'More',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="dots-horizontal" color={String(color)} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerButton: {
    marginRight: 16,
  },
  icon: {
    opacity: 1,
  },
  iconPressed: {
    opacity: 0.5,
  },
});
