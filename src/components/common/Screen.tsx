import { type ReactElement, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View, type ViewStyle } from 'react-native';
import { useTheme } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { spacing } from '@/theme';

interface ScreenProps {
  children: ReactNode;
  scrollable?: boolean;
  style?: ViewStyle;
  contentStyle?: ViewStyle;
  /** Extra bottom padding for tab bar / FAB clearance. */
  bottomInset?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
}

export function Screen({
  children,
  scrollable = false,
  style,
  contentStyle,
  bottomInset = true,
  refreshing = false,
  onRefresh,
}: ScreenProps) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { horizontalGutter, contentMaxWidth, isCompact } = useResponsiveLayout();

  const paddingBottom =
    (bottomInset ? spacing.xxxl : spacing.lg) + (bottomInset ? 0 : insets.bottom);

  const contentStyles = [
    styles.content,
    {
      paddingHorizontal: horizontalGutter,
      paddingTop: isCompact ? spacing.xl : spacing.xxl,
      paddingBottom,
      maxWidth: contentMaxWidth,
      width: '100%' as const,
      alignSelf: 'center' as const,
    },
    contentStyle,
  ];

  const containerStyle = [styles.container, { backgroundColor: theme.colors.background }, style];

  if (scrollable) {
    const refreshControl: ReactElement | undefined = onRefresh ? (
      <RefreshControl
        refreshing={refreshing}
        onRefresh={onRefresh}
        tintColor={theme.colors.primary}
        colors={[theme.colors.primary]}
      />
    ) : undefined;

    return (
      <ScrollView
        style={containerStyle}
        contentContainerStyle={contentStyles}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
      >
        {children}
      </ScrollView>
    );
  }

  return <View style={[containerStyle, contentStyles]}>{children}</View>;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
  },
});
