import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text, useTheme } from 'react-native-paper';

import { iconSizes, radii, spacing, type MaterialIconName } from '@/theme';

export interface QuickAction {
  id: string;
  label: string;
  icon: MaterialIconName;
  onPress: () => void;
}

interface QuickActionsRowProps {
  actions: QuickAction[];
}

export function QuickActionsRow({ actions }: QuickActionsRowProps) {
  const theme = useTheme();

  return (
    <View style={styles.row}>
      {actions.map((action) => (
        <Pressable
          key={action.id}
          onPress={action.onPress}
          accessibilityRole="button"
          accessibilityLabel={action.label}
          style={({ pressed }) => [
            styles.action,
            {
              backgroundColor: theme.colors.elevation.level1,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <View style={[styles.iconWrap, { backgroundColor: theme.colors.secondaryContainer }]}>
            <MaterialCommunityIcons
              name={action.icon}
              size={iconSizes.lg}
              color={theme.colors.onSecondaryContainer}
            />
          </View>
          <Text variant="labelMedium" style={styles.label} numberOfLines={2}>
            {action.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  action: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    borderRadius: radii.lg,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radii.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    textAlign: 'center',
  },
});
