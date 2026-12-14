import { StyleSheet } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import { BalanceCard } from '@/components/cards';
import { Screen } from '@/components/common';
import { APP_NAME } from '@/constants/app';
import { spacing } from '@/constants/spacing';
import { useAuth } from '@/features/auth';
import { useAppStore } from '@/stores/appStore';

export default function HomeScreen() {
  const theme = useTheme();
  const currency = useAppStore((state) => state.currency);
  const { user } = useAuth();
  const displayName =
    (user?.user_metadata?.full_name as string | undefined) || user?.email || 'there';

  return (
    <Screen>
      <Text variant="headlineMedium" style={styles.brand}>
        {APP_NAME}
      </Text>
      <Text variant="bodyLarge" style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
        Welcome, {displayName}
      </Text>
      <BalanceCard balance={0} currency={currency} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: {
    fontWeight: '700',
  },
  subtitle: {
    marginTop: spacing.xs,
    marginBottom: spacing.xxl,
  },
});
