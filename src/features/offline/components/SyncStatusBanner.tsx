import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button, Text, useTheme } from 'react-native-paper';

import { useAuth } from '@/features/auth';
import { invalidateFinanceQueries } from '@/features/finance/invalidateFinanceQueries';
import { listPendingMutations, type PendingMutation } from '@/features/offline/persistence';
import { flushPendingMutations, resolveConflict } from '@/features/offline/syncEngine';
import { useSyncStore } from '@/features/offline/syncStore';
import { radii, spacing } from '@/theme';

export function SyncStatusBanner() {
  const theme = useTheme();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const phase = useSyncStore((state) => state.phase);
  const pendingCount = useSyncStore((state) => state.pendingCount);
  const conflictCount = useSyncStore((state) => state.conflictCount);
  const [conflicts, setConflicts] = useState<PendingMutation[]>([]);

  useEffect(() => {
    if (!user?.id || conflictCount === 0) {
      return;
    }
    let active = true;
    void listPendingMutations(user.id).then((items) => {
      if (active) {
        setConflicts(items.filter((item) => item.status === 'conflict'));
      }
    });
    return () => {
      active = false;
    };
  }, [conflictCount, user?.id, phase]);

  const visibleConflicts = conflictCount === 0 ? [] : conflicts;

  if (!user?.id || (phase === 'synced' && pendingCount === 0 && conflictCount === 0)) {
    return null;
  }

  const message =
    phase === 'offline'
      ? `Offline. ${pendingCount} change${pendingCount === 1 ? '' : 's'} will sync when you reconnect.`
      : phase === 'syncing'
        ? 'Syncing pending changes…'
        : conflictCount > 0
          ? `${conflictCount} change${conflictCount === 1 ? '' : 's'} conflict with the server and were not overwritten.`
          : `${pendingCount} change${pendingCount === 1 ? '' : 's'} waiting to sync.`;

  return (
    <View style={[styles.banner, { backgroundColor: theme.colors.secondaryContainer }]}>
      <Text variant="bodyMedium">{message}</Text>
      {phase === 'offline' || pendingCount > 0 ? (
        <Button compact onPress={() => void flushPendingMutations(user.id)}>
          Retry sync
        </Button>
      ) : null}
      {visibleConflicts.map((item) => (
        <View key={item.id} style={styles.conflict}>
          <Text variant="bodySmall">
            {item.kind === 'create'
              ? item.input.title
              : item.kind === 'update'
                ? item.input.title
                : 'Delete'}{' '}
            could not be applied safely.
          </Text>
          <View style={styles.actions}>
            <Button
              compact
              onPress={() => {
                void resolveConflict(item.id, 'keep').then(() =>
                  invalidateFinanceQueries(queryClient),
                );
              }}
            >
              Keep mine
            </Button>
            <Button
              compact
              onPress={() => {
                void resolveConflict(item.id, 'discard').then(() =>
                  invalidateFinanceQueries(queryClient),
                );
              }}
            >
              Discard
            </Button>
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    gap: spacing.xs,
  },
  conflict: {
    marginTop: spacing.sm,
  },
  actions: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
});
