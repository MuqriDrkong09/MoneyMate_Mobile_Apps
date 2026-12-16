import { createClientId } from '@/features/offline/clientId';
import { isDeviceOnline, isLikelyOfflineError } from '@/features/offline/network';
import {
  enqueueMutation,
  listPendingMutations,
  removeMutation,
  replaceMutation,
  type PendingMutation,
} from '@/features/offline/persistence';
import { useSyncStore } from '@/features/offline/syncStore';
import type { CreateTransactionInput, UpdateTransactionInput } from '@/features/transactions/types';
import * as transactionRepository from '@/services/supabase/transactionRepository';
import { AppError } from '@/utils/errors';

let flushing = false;

async function publishStatus(
  userId: string,
  phase?: 'synced' | 'offline' | 'syncing' | 'conflict',
) {
  const items = await listPendingMutations(userId);
  const conflictCount = items.filter((item) => item.status === 'conflict').length;
  const pendingCount = items.filter((item) => item.status === 'pending').length;
  const online = await isDeviceOnline();
  const nextPhase =
    phase ??
    (conflictCount > 0
      ? 'conflict'
      : !online
        ? 'offline'
        : pendingCount > 0
          ? 'syncing'
          : 'synced');
  useSyncStore.getState().setStatus({
    phase: nextPhase,
    pendingCount,
    conflictCount,
  });
}

async function applyMutation(item: PendingMutation) {
  if (item.kind === 'create') {
    await transactionRepository.createTransaction(item.userId, item.input, item.clientId);
    return;
  }
  if (item.kind === 'update') {
    await transactionRepository.updateTransaction(
      item.userId,
      item.transactionId,
      item.input,
      item.baseUpdatedAt,
    );
    return;
  }
  await transactionRepository.deleteTransaction(
    item.userId,
    item.transactionId,
    item.baseUpdatedAt,
  );
}

export async function flushPendingMutations(userId: string) {
  if (flushing) {
    return;
  }
  flushing = true;
  try {
    const online = await isDeviceOnline();
    if (!online) {
      await publishStatus(userId, 'offline');
      return;
    }

    await publishStatus(userId, 'syncing');
    const items = await listPendingMutations(userId);

    for (const item of items) {
      if (item.status === 'conflict') {
        continue;
      }
      try {
        await applyMutation(item);
        await removeMutation(item.id);
      } catch (error) {
        const conflict = error instanceof AppError && error.code === 'SYNC_CONFLICT';
        const offline = isLikelyOfflineError(error);
        if (offline) {
          await publishStatus(userId, 'offline');
          return;
        }
        const attempts = item.attempts + 1;
        await replaceMutation(item.id, {
          ...item,
          attempts,
          status: conflict || attempts >= 5 ? 'conflict' : 'pending',
          lastError: error instanceof Error ? error.message : 'Sync failed',
        });
      }
    }

    await publishStatus(userId);
  } finally {
    flushing = false;
  }
}

export async function replaceQueuedCreate(id: string, input: CreateTransactionInput) {
  const items = await listPendingMutations();
  const existing = items.find((item) => item.id === id && item.kind === 'create');
  if (!existing || existing.kind !== 'create') {
    throw new AppError('Pending transaction not found.', 'TRANSACTION_NOT_FOUND');
  }
  const next = { ...existing, input };
  await replaceMutation(id, next);
  await publishStatus(existing.userId);
  return next;
}

export async function discardQueuedMutation(userId: string, id: string) {
  await removeMutation(id);
  await publishStatus(userId);
}

export async function queueOfflineCreate(userId: string, input: CreateTransactionInput) {
  const clientId = createClientId();
  const mutation: PendingMutation = {
    kind: 'create',
    id: `pending-${clientId}`,
    userId,
    clientId,
    input,
    attempts: 0,
    lastError: null,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  await enqueueMutation(mutation);
  await publishStatus(userId, 'offline');
  return mutation;
}

export async function queueOfflineUpdate(params: {
  userId: string;
  transactionId: string;
  baseUpdatedAt: string;
  input: UpdateTransactionInput;
}) {
  const mutation: PendingMutation = {
    kind: 'update',
    id: `update-${params.transactionId}`,
    userId: params.userId,
    transactionId: params.transactionId,
    baseUpdatedAt: params.baseUpdatedAt,
    input: params.input,
    attempts: 0,
    lastError: null,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  await enqueueMutation(mutation);
  await publishStatus(params.userId);
}

export async function queueOfflineDelete(params: {
  userId: string;
  transactionId: string;
  baseUpdatedAt: string;
}) {
  const mutation: PendingMutation = {
    kind: 'delete',
    id: `delete-${params.transactionId}`,
    userId: params.userId,
    transactionId: params.transactionId,
    baseUpdatedAt: params.baseUpdatedAt,
    attempts: 0,
    lastError: null,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
  await enqueueMutation(mutation);
  await publishStatus(params.userId);
}

export async function resolveConflict(id: string, action: 'keep' | 'discard') {
  const items = await listPendingMutations();
  const item = items.find((entry) => entry.id === id);
  if (!item) {
    return;
  }

  if (action === 'discard') {
    await removeMutation(id);
    await publishStatus(item.userId);
    return;
  }

  if (item.kind === 'create') {
    await transactionRepository.createTransaction(item.userId, item.input, item.clientId);
  } else if (item.kind === 'update') {
    await transactionRepository.updateTransaction(item.userId, item.transactionId, item.input);
  } else {
    await transactionRepository.deleteTransaction(item.userId, item.transactionId);
  }
  await removeMutation(id);
  await publishStatus(item.userId);
}

export async function refreshSyncStatus(userId: string) {
  await publishStatus(userId);
}
