import type { PendingCreate, PendingDelete, PendingUpdate } from '@/features/offline/persistence';
import {
  discardQueuedMutation,
  flushPendingMutations,
  queueOfflineCreate,
  queueOfflineDelete,
  queueOfflineUpdate,
  refreshSyncStatus,
  replaceQueuedCreate,
  resolveConflict,
} from '@/features/offline/syncEngine';
import { useSyncStore, type SyncPhase } from '@/features/offline/syncStore';
import type { CreateTransactionInput } from '@/features/transactions/types';
import { AppError } from '@/utils/errors';

const mockClientId = jest.fn();
const mockOnline = jest.fn();
const mockOfflineError = jest.fn();
const mockList = jest.fn();
const mockEnqueue = jest.fn();
const mockReplace = jest.fn();
const mockRemove = jest.fn();
const mockCreate = jest.fn();
const mockUpdate = jest.fn();
const mockDelete = jest.fn();

jest.mock('@/features/offline/clientId', () => ({
  createClientId: () => mockClientId(),
}));

jest.mock('@/features/offline/network', () => ({
  isDeviceOnline: () => mockOnline(),
  isLikelyOfflineError: (error: unknown) => mockOfflineError(error),
}));

jest.mock('@/features/offline/persistence', () => ({
  listPendingMutations: (userId?: string) => mockList(userId),
  enqueueMutation: (mutation: unknown) => mockEnqueue(mutation),
  replaceMutation: (id: string, next: unknown) => mockReplace(id, next),
  removeMutation: (id: string) => mockRemove(id),
}));

jest.mock('@/services/supabase/transactionRepository', () => ({
  createTransaction: (...args: unknown[]) => mockCreate(...args),
  updateTransaction: (...args: unknown[]) => mockUpdate(...args),
  deleteTransaction: (...args: unknown[]) => mockDelete(...args),
}));

const ISO = '2026-12-18T03:04:05.000Z';

const input: CreateTransactionInput = {
  title: 'Lunch',
  amount: 12.5,
  type: 'expense',
  category_id: 'cat-food',
  description: 'Nasi',
  transaction_date: '2026-12-18',
  payment_method: 'cash',
};

type Queued = PendingCreate | PendingUpdate | PendingDelete;

const queue: Queued[] = [];
const phases: SyncPhase[] = [];
const originalSetStatus = useSyncStore.getState().setStatus;

function pendingCreate(overrides: Partial<PendingCreate> = {}): PendingCreate {
  return {
    kind: 'create',
    id: 'pending-1',
    userId: 'user-1',
    clientId: 'client-1',
    input,
    attempts: 0,
    lastError: null,
    status: 'pending',
    createdAt: ISO,
    ...overrides,
  };
}

function pendingUpdate(overrides: Partial<PendingUpdate> = {}): PendingUpdate {
  return {
    kind: 'update',
    id: 'pending-2',
    userId: 'user-1',
    transactionId: 'tx-1',
    baseUpdatedAt: ISO,
    input,
    attempts: 0,
    lastError: null,
    status: 'pending',
    createdAt: ISO,
    ...overrides,
  };
}

function pendingDelete(overrides: Partial<PendingDelete> = {}): PendingDelete {
  return {
    kind: 'delete',
    id: 'pending-3',
    userId: 'user-1',
    transactionId: 'tx-2',
    baseUpdatedAt: ISO,
    attempts: 0,
    lastError: null,
    status: 'pending',
    createdAt: ISO,
    ...overrides,
  };
}

function expectStatus(phase: SyncPhase, pendingCount: number, conflictCount: number) {
  expect(useSyncStore.getState()).toEqual(
    expect.objectContaining({ phase, pendingCount, conflictCount, lastError: null }),
  );
}

async function rejection(run: Promise<unknown>): Promise<AppError> {
  try {
    await run;
  } catch (error) {
    return error as AppError;
  }
  throw new Error('Expected the promise to reject');
}

describe('syncEngine', () => {
  beforeEach(() => {
    queue.length = 0;
    phases.length = 0;
    jest.spyOn(Date.prototype, 'toISOString').mockReturnValue(ISO);
    mockClientId.mockReset();
    mockOnline.mockReset();
    mockOfflineError.mockReset();
    mockList.mockReset();
    mockEnqueue.mockReset();
    mockReplace.mockReset();
    mockRemove.mockReset();
    mockCreate.mockReset();
    mockUpdate.mockReset();
    mockDelete.mockReset();
    mockClientId.mockReturnValue('abc');
    mockOnline.mockResolvedValue(true);
    mockOfflineError.mockReturnValue(false);
    mockCreate.mockResolvedValue({ id: 'tx-new' });
    mockUpdate.mockResolvedValue({ id: 'tx-1' });
    mockDelete.mockResolvedValue(undefined);
    mockList.mockImplementation(async (userId?: string) =>
      userId ? queue.filter((item) => item.userId === userId) : [...queue],
    );
    mockEnqueue.mockImplementation(async (mutation: Queued) => {
      const withoutDuplicate = queue.filter((item) => item.id !== mutation.id);
      queue.splice(0, queue.length, mutation, ...withoutDuplicate);
    });
    mockReplace.mockImplementation(async (id: string, next: Queued) => {
      for (let index = 0; index < queue.length; index += 1) {
        if (queue[index]?.id === id) {
          queue[index] = next;
        }
      }
    });
    mockRemove.mockImplementation(async (id: string) => {
      const remaining = queue.filter((item) => item.id !== id);
      queue.splice(0, queue.length, ...remaining);
    });
    useSyncStore.setState({
      phase: 'synced',
      pendingCount: 0,
      conflictCount: 0,
      lastError: null,
      setStatus: (status) => {
        phases.push(status.phase);
        originalSetStatus(status);
      },
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('flushPendingMutations', () => {
    it('ignores a second flush while the first one is still running', async () => {
      let resolveOnline: (value: boolean) => void = () => undefined;
      mockOnline.mockReset();
      mockOnline.mockImplementationOnce(
        () =>
          new Promise<boolean>((resolve) => {
            resolveOnline = resolve;
          }),
      );
      mockOnline.mockResolvedValue(true);

      const first = flushPendingMutations('user-1');
      await expect(flushPendingMutations('user-1')).resolves.toBeUndefined();
      expect(mockOnline).toHaveBeenCalledTimes(1);

      resolveOnline(true);
      await first;
      expect(phases).toEqual(['syncing', 'synced']);

      await flushPendingMutations('user-1');
      expect(phases).toEqual(['syncing', 'synced', 'syncing', 'synced']);
    });

    it('publishes offline and does not apply mutations when the device is offline', async () => {
      mockOnline.mockResolvedValue(false);
      queue.push(pendingCreate());

      await expect(flushPendingMutations('user-1')).resolves.toBeUndefined();

      expect(mockCreate).not.toHaveBeenCalled();
      expect(queue).toEqual([pendingCreate()]);
      expect(phases).toEqual(['offline']);
      expectStatus('offline', 1, 0);
    });

    it('applies pending mutations for the signed-in user and skips conflicts', async () => {
      const created = pendingCreate();
      const updated = pendingUpdate();
      const deleted = pendingDelete({ status: 'conflict' });
      const otherUser = pendingCreate({
        id: 'pending-other',
        userId: 'user-2',
        clientId: 'client-2',
      });
      queue.push(deleted, created, updated, otherUser);

      await flushPendingMutations('user-1');

      expect(mockCreate).toHaveBeenCalledWith('user-1', input, 'client-1');
      expect(mockUpdate).toHaveBeenCalledWith('user-1', 'tx-1', input, ISO);
      expect(mockDelete).not.toHaveBeenCalled();
      expect(queue.map((item) => item.id)).toEqual(['pending-3', 'pending-other']);
      expect(phases).toEqual(['syncing', 'conflict']);
      expectStatus('conflict', 0, 1);
    });

    it('stops after an offline error and leaves that mutation queued', async () => {
      const created = pendingCreate();
      const updated = pendingUpdate();
      const deleted = pendingDelete();
      queue.push(created, updated, deleted);
      mockUpdate.mockRejectedValueOnce(new Error('network'));
      mockOfflineError.mockReturnValueOnce(true);

      await flushPendingMutations('user-1');

      expect(mockCreate).toHaveBeenCalledTimes(1);
      expect(mockDelete).not.toHaveBeenCalled();
      expect(mockOfflineError).toHaveBeenCalledWith(expect.any(Error));
      expect(queue).toEqual([updated, deleted]);
      expect(phases).toEqual(['syncing', 'offline']);
      expectStatus('offline', 2, 0);
    });

    it('returns offline before marking a sync conflict', async () => {
      queue.push(pendingCreate(), pendingUpdate());
      const error = new AppError('changed', 'SYNC_CONFLICT');
      mockCreate.mockRejectedValueOnce(error);
      mockOfflineError.mockReturnValueOnce(true);

      await flushPendingMutations('user-1');

      expect(mockUpdate).not.toHaveBeenCalled();
      expect(queue[0]).toEqual(pendingCreate());
      expect(phases).toEqual(['syncing', 'offline']);
    });

    it('marks a server conflict and continues with the next mutation', async () => {
      const updated = pendingUpdate();
      const deleted = pendingDelete();
      queue.push(updated, deleted);
      mockUpdate.mockRejectedValueOnce(
        new AppError('This transaction changed on the server.', 'SYNC_CONFLICT'),
      );

      await flushPendingMutations('user-1');

      expect(mockDelete).toHaveBeenCalledWith('user-1', 'tx-2', ISO);
      expect(queue).toEqual([
        {
          ...updated,
          attempts: 1,
          status: 'conflict',
          lastError: 'This transaction changed on the server.',
        },
      ]);
      expect(phases).toEqual(['syncing', 'conflict']);
      expectStatus('conflict', 0, 1);
    });

    it('keeps a retry pending until the fifth failure', async () => {
      const created = pendingCreate({ attempts: 3 });
      queue.push(created);
      mockCreate.mockRejectedValue(new Error('timeout'));

      await flushPendingMutations('user-1');

      expect(queue[0]).toEqual({
        ...created,
        attempts: 4,
        status: 'pending',
        lastError: 'timeout',
      });
      expect(phases).toEqual(['syncing', 'syncing']);
      expectStatus('syncing', 1, 0);

      await flushPendingMutations('user-1');

      expect(queue[0]).toEqual({
        ...created,
        attempts: 5,
        status: 'conflict',
        lastError: 'timeout',
      });
      expect(phases).toEqual(['syncing', 'syncing', 'syncing', 'conflict']);
      expectStatus('conflict', 0, 1);
    });

    it('stores a fallback message when the failure is not an error', async () => {
      const created = pendingCreate();
      queue.push(created);
      mockCreate.mockRejectedValueOnce('boom');

      await flushPendingMutations('user-1');

      expect(queue[0]).toEqual({
        ...created,
        attempts: 1,
        status: 'pending',
        lastError: 'Sync failed',
      });
    });

    it('clears the flush lock when loading the queue fails', async () => {
      mockList.mockRejectedValueOnce(new Error('list failed'));

      await expect(flushPendingMutations('user-1')).rejects.toThrow('list failed');

      queue.push(pendingCreate());
      await flushPendingMutations('user-1');
      expect(queue).toEqual([]);
      expect(mockCreate).toHaveBeenCalledTimes(1);
    });
  });

  describe('refreshSyncStatus', () => {
    it.each<[string, boolean, SyncPhase, number, number]>([
      ['synced', true, 'synced', 0, 0],
      ['syncing', true, 'syncing', 1, 0],
      ['offline', false, 'offline', 1, 0],
      ['conflict while online', true, 'conflict', 1, 1],
      ['conflict while offline', false, 'conflict', 1, 1],
    ])('reports %s', async (_label, online, phase, pendingCount, conflictCount) => {
      mockOnline.mockResolvedValue(online);
      if (pendingCount > 0) {
        queue.push(pendingCreate());
      }
      if (conflictCount > 0) {
        queue.push(pendingUpdate({ status: 'conflict' }));
      }

      await refreshSyncStatus('user-1');

      expect(phases).toEqual([phase]);
      expectStatus(phase, pendingCount, conflictCount);
    });
  });

  describe('queue helpers', () => {
    it('queues a create and reports offline', async () => {
      const queued = await queueOfflineCreate('user-1', input);

      expect(mockClientId).toHaveBeenCalledTimes(1);
      expect(queued).toEqual({
        kind: 'create',
        id: 'pending-abc',
        userId: 'user-1',
        clientId: 'abc',
        input,
        attempts: 0,
        lastError: null,
        status: 'pending',
        createdAt: ISO,
      });
      expect(queue).toEqual([queued]);
      expect(phases).toEqual(['offline']);
      expectStatus('offline', 1, 0);
    });

    it('queues an update and derives the phase from the signed-in user', async () => {
      queue.push(pendingDelete({ id: 'conflict-other', userId: 'user-2', status: 'conflict' }));

      await queueOfflineUpdate({
        userId: 'user-1',
        transactionId: 'tx-9',
        baseUpdatedAt: ISO,
        input,
      });

      expect(queue[0]).toEqual({
        kind: 'update',
        id: 'update-tx-9',
        userId: 'user-1',
        transactionId: 'tx-9',
        baseUpdatedAt: ISO,
        input,
        attempts: 0,
        lastError: null,
        status: 'pending',
        createdAt: ISO,
      });
      expectStatus('syncing', 1, 0);

      mockOnline.mockResolvedValue(false);
      await queueOfflineUpdate({
        userId: 'user-1',
        transactionId: 'tx-8',
        baseUpdatedAt: ISO,
        input,
      });
      expectStatus('offline', 2, 0);
    });

    it('queues a delete and lets an existing conflict win the phase', async () => {
      queue.push(pendingCreate({ status: 'conflict' }));

      await queueOfflineDelete({
        userId: 'user-1',
        transactionId: 'tx-4',
        baseUpdatedAt: ISO,
      });

      expect(queue[0]).toEqual({
        kind: 'delete',
        id: 'delete-tx-4',
        userId: 'user-1',
        transactionId: 'tx-4',
        baseUpdatedAt: ISO,
        attempts: 0,
        lastError: null,
        status: 'pending',
        createdAt: ISO,
      });
      expectStatus('conflict', 1, 1);
    });

    it('replaces a queued create and publishes that user status', async () => {
      const created = pendingCreate({ userId: 'user-2' });
      queue.push(created, pendingUpdate());
      const nextInput = { ...input, title: 'Dinner' };

      await expect(replaceQueuedCreate(created.id, nextInput)).resolves.toEqual({
        ...created,
        input: nextInput,
      });

      expect(queue[0]).toEqual({ ...created, input: nextInput });
      expect(mockOnline).toHaveBeenCalled();
      expectStatus('syncing', 1, 0);
    });

    it.each([
      ['missing', 'missing'],
      ['not a create', 'pending-2'],
    ])('throws when the queued create is %s', async (_label, id) => {
      queue.push(pendingCreate(), pendingUpdate());

      const error = await rejection(replaceQueuedCreate(id, input));

      expect(error).toBeInstanceOf(AppError);
      expect(error.message).toBe('Pending transaction not found.');
      expect(error.code).toBe('TRANSACTION_NOT_FOUND');
      expect(queue).toHaveLength(2);
      expect(phases).toEqual([]);
    });

    it('discards a queued mutation and publishes the requested user', async () => {
      queue.push(pendingCreate({ userId: 'user-2' }), pendingUpdate());

      await discardQueuedMutation('user-1', 'pending-1');

      expect(queue).toEqual([pendingUpdate()]);
      expectStatus('syncing', 1, 0);
    });
  });

  describe('resolveConflict', () => {
    it('does nothing when the mutation is missing', async () => {
      queue.push(pendingCreate());

      await expect(resolveConflict('missing', 'discard')).resolves.toBeUndefined();

      expect(queue).toHaveLength(1);
      expect(mockRemove).not.toHaveBeenCalled();
      expect(mockCreate).not.toHaveBeenCalled();
      expect(phases).toEqual([]);
    });

    it('discards a conflict without writing to the server', async () => {
      const created = pendingCreate({ status: 'conflict' });
      queue.push(created, pendingUpdate({ userId: 'user-2' }));

      await resolveConflict(created.id, 'discard');

      expect(mockCreate).not.toHaveBeenCalled();
      expect(queue).toEqual([pendingUpdate({ userId: 'user-2' })]);
      expectStatus('synced', 0, 0);
    });

    it('keeps a create by saving it without the expected timestamp', async () => {
      const created = pendingCreate({ status: 'conflict' });
      queue.push(created);

      await resolveConflict(created.id, 'keep');

      expect(mockCreate).toHaveBeenCalledWith('user-1', input, 'client-1');
      expect(queue).toEqual([]);
      expectStatus('synced', 0, 0);
    });

    it('keeps an update without the original timestamp check', async () => {
      const updated = pendingUpdate({ status: 'conflict' });
      queue.push(updated);

      await resolveConflict(updated.id, 'keep');

      expect(mockUpdate).toHaveBeenCalledWith('user-1', 'tx-1', input);
      expect(mockUpdate.mock.calls[0]).toHaveLength(3);
      expect(queue).toEqual([]);
    });

    it('keeps a delete without the original timestamp check', async () => {
      const deleted = pendingDelete({ status: 'conflict' });
      queue.push(deleted);

      await resolveConflict(deleted.id, 'keep');

      expect(mockDelete).toHaveBeenCalledWith('user-1', 'tx-2');
      expect(mockDelete.mock.calls[0]).toHaveLength(2);
      expect(queue).toEqual([]);
    });

    it('leaves the mutation queued when keeping it fails', async () => {
      const created = pendingCreate({ status: 'conflict' });
      queue.push(created);
      mockCreate.mockRejectedValueOnce(new Error('save failed'));

      await expect(resolveConflict(created.id, 'keep')).rejects.toThrow('save failed');

      expect(queue).toEqual([created]);
      expect(mockRemove).not.toHaveBeenCalled();
      expect(phases).toEqual([]);
    });
  });
});
