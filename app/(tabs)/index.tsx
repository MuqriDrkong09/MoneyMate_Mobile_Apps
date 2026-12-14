import { StyleSheet, View } from 'react-native';
import { Card, Text, useTheme } from 'react-native-paper';

import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { formatCurrency } from '@/src/lib/currency';
import { useAppStore } from '@/src/stores/appStore';

export default function HomeScreen() {
  const theme = useTheme();
  const currency = useAppStore((state) => state.currency);
  const { user } = useAuth();
  const sampleBalance = 0;
  const displayName =
    (user?.user_metadata?.full_name as string | undefined) || user?.email || 'there';

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text variant="headlineMedium" style={styles.brand}>
        MoneyMate
      </Text>
      <Text variant="bodyLarge" style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
        Welcome, {displayName}
      </Text>

      <Card style={styles.card} mode="elevated">
        <Card.Content>
          <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
            Current balance
          </Text>
          <Text variant="displaySmall" style={styles.balance}>
            {formatCurrency(sampleBalance, currency)}
          </Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Your accounts and transactions will appear here after you add them.
          </Text>
        </Card.Content>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  brand: {
    fontWeight: '700',
  },
  subtitle: {
    marginTop: 4,
    marginBottom: 24,
  },
  card: {
    borderRadius: 16,
  },
  balance: {
    marginVertical: 8,
    fontWeight: '700',
  },
});
