import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, List, Snackbar, Text, useTheme } from 'react-native-paper';

import { useAuth } from '@/src/features/auth/hooks/useAuth';
import { env } from '@/src/lib/env';
import { useAppStore } from '@/src/stores/appStore';

export default function MoreScreen() {
  const theme = useTheme();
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
      const message = error instanceof Error ? error.message : 'Unable to sign out.';
      setErrorMessage(message);
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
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
          onPress={handleSignOut}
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
  signOut: {
    marginHorizontal: 8,
    marginTop: 8,
  },
});
