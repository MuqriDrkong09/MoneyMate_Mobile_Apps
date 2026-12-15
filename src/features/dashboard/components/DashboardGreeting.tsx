import { StyleSheet, View } from 'react-native';
import { Avatar, Text, useTheme } from 'react-native-paper';

import { spacing } from '@/theme';

interface DashboardGreetingProps {
  displayName: string;
  subtitle?: string;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) {
    return 'Good morning';
  }
  if (hour < 18) {
    return 'Good afternoon';
  }
  return 'Good evening';
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'M';
  }
  if (parts.length === 1) {
    return parts[0].charAt(0).toUpperCase();
  }
  return `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase();
}

export function DashboardGreeting({ displayName, subtitle }: DashboardGreetingProps) {
  const theme = useTheme();
  const firstName = displayName.trim().split(/\s+/)[0] || 'there';

  return (
    <View style={styles.row}>
      <View style={styles.text}>
        <Text variant="labelLarge" style={{ color: theme.colors.onSurfaceVariant }}>
          {getGreeting()}
        </Text>
        <Text variant="headlineSmall" style={styles.name} numberOfLines={1}>
          {firstName}
        </Text>
        {subtitle ? (
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <Avatar.Text
        size={52}
        label={getInitials(displayName)}
        style={{ backgroundColor: theme.colors.primary }}
        color={theme.colors.onPrimary}
        accessibilityLabel={`${displayName} avatar`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.lg,
    marginBottom: spacing.xxl,
  },
  text: {
    flex: 1,
    gap: spacing.xs / 2,
  },
  name: {
    marginTop: spacing.xs / 2,
  },
});
