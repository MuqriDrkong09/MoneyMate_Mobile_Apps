import { useSyncStore, type SyncPhase } from '@/features/offline/syncStore';

describe('useSyncStore', () => {
  beforeEach(() => {
    useSyncStore.getState().setStatus({
      phase: 'synced',
      pendingCount: 0,
      conflictCount: 0,
    });
  });

  it('starts synced with nothing pending', () => {
    expect(useSyncStore.getState()).toEqual(
      expect.objectContaining({
        phase: 'synced',
        pendingCount: 0,
        conflictCount: 0,
        lastError: null,
      }),
    );
    expect(typeof useSyncStore.getState().setStatus).toBe('function');
  });

  it.each<SyncPhase>(['synced', 'offline', 'syncing', 'conflict'])(
    'stores the %s phase',
    (phase) => {
      const { setStatus } = useSyncStore.getState();

      setStatus({ phase, pendingCount: 4, conflictCount: 2, lastError: 'network' });

      expect(useSyncStore.getState()).toEqual(
        expect.objectContaining({
          phase,
          pendingCount: 4,
          conflictCount: 2,
          lastError: 'network',
          setStatus,
        }),
      );
    },
  );

  it('clears the last error when the next status omits it', () => {
    const { setStatus } = useSyncStore.getState();
    setStatus({ phase: 'offline', pendingCount: 1, conflictCount: 0, lastError: 'network' });

    setStatus({ phase: 'syncing', pendingCount: 1, conflictCount: 0 });

    expect(useSyncStore.getState().lastError).toBeNull();
    expect(useSyncStore.getState().setStatus).toBe(setStatus);
  });

  it('uses null when the last error is explicitly empty', () => {
    useSyncStore.getState().setStatus({
      phase: 'conflict',
      pendingCount: 0,
      conflictCount: 1,
      lastError: undefined,
    });
    expect(useSyncStore.getState().lastError).toBeNull();

    useSyncStore.getState().setStatus({
      phase: 'conflict',
      pendingCount: 0,
      conflictCount: 1,
      lastError: null,
    });
    expect(useSyncStore.getState().lastError).toBeNull();

    useSyncStore.getState().setStatus({
      phase: 'offline',
      pendingCount: 0,
      conflictCount: 0,
      lastError: '',
    });
    expect(useSyncStore.getState().lastError).toBe('');
  });

  it('notifies subscribers until they unsubscribe', () => {
    const listener = jest.fn();
    const unsubscribe = useSyncStore.subscribe(listener);

    useSyncStore.getState().setStatus({
      phase: 'syncing',
      pendingCount: 3,
      conflictCount: 1,
      lastError: 'timeout',
    });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener.mock.calls[0][0]).toEqual(
      expect.objectContaining({
        phase: 'syncing',
        pendingCount: 3,
        conflictCount: 1,
        lastError: 'timeout',
      }),
    );

    unsubscribe();
    useSyncStore.getState().setStatus({ phase: 'synced', pendingCount: 0, conflictCount: 0 });

    expect(listener).toHaveBeenCalledTimes(1);
    expect(useSyncStore.getState().phase).toBe('synced');
  });
});
