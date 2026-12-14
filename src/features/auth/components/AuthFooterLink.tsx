import { Link, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Button, Text } from 'react-native-paper';

import { spacing } from '@/theme';

interface AuthFooterLinkProps {
  prompt: string;
  label: string;
  href: Href;
  accessibilityLabel?: string;
}

export function AuthFooterLink({ prompt, label, href, accessibilityLabel }: AuthFooterLinkProps) {
  return (
    <View style={styles.footer}>
      <Text variant="bodyMedium">{prompt}</Text>
      <Link href={href} asChild>
        <Button mode="text" compact accessibilityLabel={accessibilityLabel ?? label}>
          {label}
        </Button>
      </Link>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    marginTop: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    flexWrap: 'wrap',
  },
});
