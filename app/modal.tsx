import { StatusBar } from 'expo-status-bar';
import { Platform, StyleSheet } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import { Screen } from '@/components/common';
import { APP_NAME } from '@/constants/app';
import { spacing } from '@/constants/spacing';

export default function AboutModal() {
  const theme = useTheme();

  return (
    <Screen contentStyle={styles.content}>
      <Text variant="headlineSmall" style={styles.title}>
        {APP_NAME}
      </Text>
      <Text
        variant="bodyLarge"
        style={[styles.description, { color: theme.colors.onSurfaceVariant }]}
      >
        A personal finance tracker for monitoring balances, budgets, and spending — built with Expo
        and React Native.
      </Text>
      <StatusBar style={Platform.OS === 'ios' ? 'light' : 'auto'} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    marginBottom: spacing.md,
    fontWeight: '700',
  },
  description: {
    textAlign: 'center',
  },
});
