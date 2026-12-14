import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Redirect, Tabs } from 'expo-router';
import { useTheme } from 'react-native-paper';

import { LoadingState } from '@/components/common';
import { AUTH_REDIRECT } from '@/constants/app';
import { navigationColors } from '@/constants/navigationColors';
import { env } from '@/config/env';
import { useAuth } from '@/features/auth';
import { useColorScheme } from '@/hooks/useColorScheme';
import { iconSizes, navIcons } from '@/theme';

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const theme = useTheme();
  const { isAuthenticated, isInitialized, isLoading } = useAuth();
  const nav = navigationColors[colorScheme];

  if (!isInitialized || isLoading) {
    return <LoadingState />;
  }

  if (env.isSupabaseConfigured && !isAuthenticated) {
    return <Redirect href={AUTH_REDIRECT.signedOut} />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: true,
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.onSurface,
        headerShadowVisible: false,
        tabBarActiveTintColor: nav.tint,
        tabBarInactiveTintColor: nav.tabIconDefault,
        tabBarStyle: {
          backgroundColor: theme.colors.surface,
          borderTopColor: nav.border,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? navIcons.homeActive : navIcons.home}
              color={String(color)}
              size={iconSizes.lg}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="transactions"
        options={{
          title: 'Transactions',
          tabBarIcon: ({ color }) => (
            <MaterialCommunityIcons
              name={navIcons.transactions}
              color={String(color)}
              size={iconSizes.lg}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="budgets"
        options={{
          title: 'Budgets',
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? navIcons.budgetsActive : navIcons.budgets}
              color={String(color)}
              size={iconSizes.lg}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics"
        options={{
          title: 'Analytics',
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? navIcons.analyticsActive : navIcons.analytics}
              color={String(color)}
              size={iconSizes.lg}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, focused }) => (
            <MaterialCommunityIcons
              name={focused ? navIcons.profileActive : navIcons.profile}
              color={String(color)}
              size={iconSizes.lg}
            />
          ),
        }}
      />
    </Tabs>
  );
}
