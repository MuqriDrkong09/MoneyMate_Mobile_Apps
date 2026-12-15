import { type ReactNode } from 'react';
import { Platform, StyleSheet, useWindowDimensions } from 'react-native';
import { Button, Dialog, Portal, Text, useTheme } from 'react-native-paper';

import { radii, spacing } from '@/theme';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  errorMessage?: string | null;
  confirmLabel?: string;
  cancelLabel?: string;
  loading?: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
  /** Optional extra content under the message (e.g. custom warning). */
  children?: ReactNode;
}

/**
 * Paper Dialog constrained for web + mobile so it doesn't stretch full-bleed
 * (RN Web often expands Surface/Dialog to the viewport width).
 */
export function ConfirmDialog({
  visible,
  title,
  message,
  errorMessage,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  onDismiss,
  children,
}: ConfirmDialogProps) {
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const dialogWidth = Math.min(420, Math.max(280, width - spacing.xxl * 2));

  return (
    <Portal>
      <Dialog
        visible={visible}
        onDismiss={loading ? undefined : onDismiss}
        style={[
          styles.dialog,
          {
            width: dialogWidth,
            maxWidth: dialogWidth,
            backgroundColor: theme.colors.elevation.level3,
          },
          Platform.OS === 'web' ? styles.dialogWeb : null,
        ]}
      >
        <Dialog.Title>{title}</Dialog.Title>
        <Dialog.Content>
          <Text variant="bodyMedium">{message}</Text>
          {children}
          {errorMessage ? (
            <Text variant="bodySmall" style={{ color: theme.colors.error, marginTop: spacing.md }}>
              {errorMessage}
            </Text>
          ) : null}
        </Dialog.Content>
        <Dialog.Actions style={styles.actions}>
          <Button mode="text" onPress={onDismiss} disabled={loading} compact>
            {cancelLabel}
          </Button>
          <Button mode="contained" onPress={onConfirm} loading={loading} disabled={loading} compact>
            {confirmLabel}
          </Button>
        </Dialog.Actions>
      </Dialog>
    </Portal>
  );
}

const styles = StyleSheet.create({
  dialog: {
    alignSelf: 'center',
    borderRadius: radii.lg,
    marginHorizontal: spacing.lg,
  },
  dialogWeb: {
    // Keep the modal centered in wide browser windows.
    maxWidth: 420,
  },
  actions: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
    gap: spacing.xs,
  },
});
