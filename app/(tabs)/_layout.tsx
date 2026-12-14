import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Link, Redirect, Tabs } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { useTheme } from 'react-native-paper';

import { useColorScheme } from '@/components/useColorScheme';
import Colors from '@/constants/Colors';
import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { env } from '@/src/lib/env';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const theme = useTheme();
  const { isAuthenticated, isInitialized, isLoading } = useAuth();

  if (!isInitialized || isLoading) {
    return (
      <View style={[styles.loading, { backgroundColor: theme.colors.background }]}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </View>
    );
  }

  if (env.isSupabaseConfigured && !isAuthenticated) {
    return <Redirect href="/(auth)/sign-in" />;
  }

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors[colorScheme].tint,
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
                    color={Colors[colorScheme].text}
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
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
