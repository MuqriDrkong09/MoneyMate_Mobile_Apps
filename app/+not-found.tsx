import { Link, Stack } from 'expo-router';
import { StyleSheet } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import { Screen } from '@/components/common';
import { spacing } from '@/constants/spacing';

export default function NotFoundScreen() {
  const theme = useTheme();

  return (
    <>
      <Stack.Screen options={{ title: 'Oops!' }} />
      <Screen contentStyle={styles.content}>
        <Text variant="titleLarge">This screen does not exist.</Text>
        <Link href="/" style={styles.link}>
          <Text variant="bodyLarge" style={{ color: theme.colors.primary }}>
            Go to home screen
          </Text>
        </Link>
      </Screen>
    </>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: {
    marginTop: spacing.lg,
    paddingVertical: spacing.md,
  },
});
