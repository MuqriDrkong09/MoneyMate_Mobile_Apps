import Constants from 'expo-constants';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Avatar, List, Snackbar, Text, useTheme } from 'react-native-paper';

import { AppButton, Screen } from '@/components';
import { env } from '@/config/env';
import { NotificationPreferencesCard } from '@/features/notifications/components/NotificationPreferencesCard';
import { ChangePasswordForm } from '@/features/settings/components/ChangePasswordForm';
import { radii, spacing, uiIcons } from '@/theme';
import type { SupportedCurrency } from '@/types/currency';
import { getErrorMessage } from '@/utils/errors';

interface ProfileScreenViewProps {
  email?: string | null;
  displayName: string;
  currency: SupportedCurrency;
  isAuthenticated: boolean;
  onSignOut: () => Promise<void>;
}

export function ProfileScreenView({
  email,
  displayName,
  currency,
  isAuthenticated,
  onSignOut,
}: ProfileScreenViewProps) {
  const theme = useTheme();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const initials = displayName.trim().charAt(0).toUpperCase() || 'M';

  const handleSignOut = async () => {
    setIsSigningOut(true);
    setErrorMessage(null);
    try {
      await onSignOut();
    } catch (error) {
      setErrorMessage(getErrorMessage(error, 'Unable to sign out.'));
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <Screen scrollable contentStyle={styles.content}>
      <View style={styles.header}>
        <Avatar.Text
          size={72}
          label={initials}
          style={{ backgroundColor: theme.colors.primary }}
          color={theme.colors.onPrimary}
        />
        <Text variant="headlineSmall" style={styles.name}>
          {displayName}
        </Text>
        {email ? (
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            {email}
          </Text>
        ) : null}
      </View>

      {isAuthenticated ? <NotificationPreferencesCard /> : null}

      <List.Section>
        <List.Subheader>Preferences</List.Subheader>
        <List.Item
          title="Currency"
          description={currency}
          left={(props) => <List.Icon {...props} icon="currency-usd" />}
          style={[styles.item, { backgroundColor: theme.colors.elevation.level1 }]}
        />
        <List.Item
          title="Appearance"
          description="Follows system light / dark"
          left={(props) => <List.Icon {...props} icon="theme-light-dark" />}
          style={[styles.item, { backgroundColor: theme.colors.elevation.level1 }]}
        />
      </List.Section>

      {isAuthenticated && email ? (
        <List.Section>
          <List.Subheader>Security</List.Subheader>
          {!showChangePassword ? (
            <List.Item
              title="Change password"
              description="Update your password while signed in"
              left={(props) => <List.Icon {...props} icon="lock-reset" />}
              right={(props) => <List.Icon {...props} icon="chevron-right" />}
              onPress={() => setShowChangePassword(true)}
              style={[styles.item, { backgroundColor: theme.colors.elevation.level1 }]}
              accessibilityRole="button"
              accessibilityLabel="Change password"
            />
          ) : (
            <ChangePasswordForm
              email={email}
              onSuccess={() => {
                setShowChangePassword(false);
                setSuccessMessage('Password updated successfully.');
              }}
              onCancel={() => setShowChangePassword(false)}
            />
          )}
        </List.Section>
      ) : null}

      <List.Section>
        <List.Subheader>About</List.Subheader>
        <List.Item
          title="Version"
          description={Constants.expoConfig?.version ?? '1.0.0'}
          left={(props) => <List.Icon {...props} icon="information-outline" />}
          style={[styles.item, { backgroundColor: theme.colors.elevation.level1 }]}
        />
        {env.appEnv !== 'production' ? (
          <>
            <List.Item
              title="Environment"
              description={env.appEnv}
              left={(props) => <List.Icon {...props} icon={uiIcons.settings} />}
              style={[styles.item, { backgroundColor: theme.colors.elevation.level1 }]}
            />
            <List.Item
              title="Supabase"
              description={env.isSupabaseConfigured ? 'Configured' : 'Not configured'}
              left={(props) => <List.Icon {...props} icon="cloud-outline" />}
              style={[styles.item, { backgroundColor: theme.colors.elevation.level1 }]}
            />
          </>
        ) : null}
      </List.Section>

      {isAuthenticated ? (
        <AppButton
          label="Sign out"
          variant="outlined"
          icon={uiIcons.signOut}
          loading={isSigningOut}
          disabled={isSigningOut}
          onPress={() => {
            void handleSignOut();
          }}
          style={styles.signOut}
          accessibilityLabel="Sign out"
        />
      ) : null}

      <Snackbar
        visible={Boolean(errorMessage)}
        onDismiss={() => setErrorMessage(null)}
        duration={4000}
      >
        {errorMessage}
      </Snackbar>
      <Snackbar
        visible={Boolean(successMessage)}
        onDismiss={() => setSuccessMessage(null)}
        duration={3500}
      >
        {successMessage}
      </Snackbar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingBottom: spacing.massive,
  },
  header: {
    alignItems: 'center',
    marginBottom: spacing.xxl,
    gap: spacing.sm,
  },
  name: {
    marginTop: spacing.md,
  },
  item: {
    borderRadius: radii.md,
    marginBottom: spacing.sm,
  },
  signOut: {
    marginTop: spacing.lg,
  },
});
