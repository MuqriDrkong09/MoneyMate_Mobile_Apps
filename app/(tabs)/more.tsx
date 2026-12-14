import { StyleSheet, View } from 'react-native';
import { List, Text, useTheme } from 'react-native-paper';

import { env } from '@/src/lib/env';
import { useAppStore } from '@/src/stores/appStore';

export default function MoreScreen() {
  const theme = useTheme();
  const currency = useAppStore((state) => state.currency);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <Text variant="headlineSmall" style={styles.title}>
        More
      </Text>

      <List.Section>
        <List.Item
          title="Currency"
          description={currency}
          left={(props) => <List.Icon {...props} icon="currency-usd" />}
        />
        <List.Item
          title="Environment"
          description={env.appEnv}
          left={(props) => <List.Icon {...props} icon="cog-outline" />}
        />
        <List.Item
          title="Supabase"
          description={env.isSupabaseConfigured ? 'Configured' : 'Not configured'}
          left={(props) => <List.Icon {...props} icon="cloud-outline" />}
        />
      </List.Section>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 12,
    paddingTop: 24,
  },
  title: {
    paddingHorizontal: 8,
    marginBottom: 8,
  },
});
