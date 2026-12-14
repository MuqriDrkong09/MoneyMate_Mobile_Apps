import { useState } from 'react';
import { StyleSheet } from 'react-native';
import { Button, List, Snackbar, Text } from 'react-native-paper';

import { Screen } from '@/components/common';
import { spacing } from '@/constants/spacing';
import { env } from '@/config/env';
import { useAuth } from '@/features/auth';
import { useAppStore } from '@/stores/appStore';
import { getErrorMessage } from '@/utils/errors';

export default function MoreScreen() {
  const currency = useAppStore((state) => state.currency);
  const { user, signOut, isAuthenticated } = useAuth();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSignOut = async () => {
    setIsSigningOut(true);
    setErrorMessage(null);

    try {
      await signOut();
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Unable to sign out.'));
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <Screen contentStyle={styles.content}>
      <Text variant="headlineSmall" style={styles.title}>
        More
      </Text>

      <List.Section>
        {isAuthenticated ? (
          <List.Item
            title="Signed in as"
            description={user?.email ?? 'Unknown user'}
            left={(props) => <List.Icon {...props} icon="account-circle-outline" />}
          />
        ) : null}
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

      {isAuthenticated ? (
        <Button
          mode="outlined"
          onPress={() => {
            void handleSignOut();
          }}
          loading={isSigningOut}
          disabled={isSigningOut}
          style={styles.signOut}
          accessibilityLabel="Sign out"
        >
          Sign out
        </Button>
      ) : null}

      <Snackbar
        visible={Boolean(errorMessage)}
        onDismiss={() => setErrorMessage(null)}
        duration={4000}
      >
        {errorMessage}
      </Snackbar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.md,
  },
  title: {
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.sm,
  },
  signOut: {
    marginHorizontal: spacing.sm,
    marginTop: spacing.sm,
  },
});
