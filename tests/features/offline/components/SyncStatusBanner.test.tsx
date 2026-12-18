import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { PaperProvider, type MD3Theme } from 'react-native-paper';

import { SyncStatusBanner } from '@/features/offline/components/SyncStatusBanner';
import type {
  PendingCreate,
  PendingDelete,
  PendingMutation,
  PendingUpdate,
} from '@/features/offline/persistence';
import { useSyncStore } from '@/features/offline/syncStore';
import type { CreateTransactionInput } from '@/features/transactions/types';
import { darkTheme, lightTheme, radii, spacing } from '@/theme';

const mockList = jest.fn();
const mockFlush = jest.fn();
const mockResolve = jest.fn();
const mockInvalidate = jest.fn();
const mockQueryClient = { id: 'query-client' };
const mockAuth: { user: { id: string } | null | undefined } = { user: { id: 'user-1' } };

jest.mock('@/features/auth', () => ({
  useAuth: () => mockAuth,
}));

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => mockQueryClient,
}));

jest.mock('@/features/offline/persistence', () => ({
  listPendingMutations: (userId: string) => mockList(userId),
}));

jest.mock('@/features/offline/syncEngine', () => ({
  flushPendingMutations: (userId: string) => mockFlush(userId),
  resolveConflict: (id: string, action: string) => mockResolve(id, action),
}));

jest.mock('@/features/finance/invalidateFinanceQueries', () => ({
  invalidateFinanceQueries: (client: unknown) => mockInvalidate(client),
}));

const input: CreateTransactionInput = {
  title: 'Lunch',
  amount: 12.5,
  type: 'expense',
  category_id: 'cat-food',
  transaction_date: '2026-12-18',
  payment_method: 'cash',
};

function pendingCreate(overrides: Partial<PendingCreate> = {}): PendingCreate {
  return {
    kind: 'create',
    id: 'create-1',
    userId: 'user-1',
    clientId: 'client-1',
    input,
    attempts: 1,
    lastError: 'conflict',
    status: 'conflict',
    createdAt: '2026-12-18T03:04:05.000Z',
    ...overrides,
  };
}

function pendingUpdate(overrides: Partial<PendingUpdate> = {}): PendingUpdate {
  return {
    kind: 'update',
    id: 'update-1',
    userId: 'user-1',
    transactionId: 'tx-1',
    baseUpdatedAt: '2026-12-18T03:04:05.000Z',
    input: { ...input, title: 'Rent' },
    attempts: 1,
    lastError: 'conflict',
    status: 'conflict',
    createdAt: '2026-12-18T03:04:05.000Z',
    ...overrides,
  };
}

function pendingDelete(overrides: Partial<PendingDelete> = {}): PendingDelete {
  return {
    kind: 'delete',
    id: 'delete-1',
    userId: 'user-1',
    transactionId: 'tx-2',
    baseUpdatedAt: '2026-12-18T03:04:05.000Z',
    attempts: 1,
    lastError: 'conflict',
    status: 'conflict',
    createdAt: '2026-12-18T03:04:05.000Z',
    ...overrides,
  };
}

function flatten(style: unknown) {
  return StyleSheet.flatten(style as StyleProp<ViewStyle>);
}

function hostStyle(node: unknown) {
  if (typeof node === 'object' && node !== null && 'props' in node) {
    return flatten((node as { props: { style?: unknown } }).props.style);
  }
  return undefined;
}

function setSync(
  phase: 'synced' | 'offline' | 'syncing' | 'conflict',
  pendingCount: number,
  conflictCount: number,
) {
  useSyncStore.getState().setStatus({ phase, pendingCount, conflictCount });
}

async function renderBanner(theme: MD3Theme = lightTheme) {
  return render(
    <PaperProvider theme={theme}>
      <SyncStatusBanner />
    </PaperProvider>,
  );
}

describe('SyncStatusBanner', () => {
  beforeEach(() => {
    mockAuth.user = { id: 'user-1' };
    mockList.mockReset();
    mockFlush.mockReset();
    mockResolve.mockReset();
    mockInvalidate.mockReset();
    mockList.mockResolvedValue([]);
    mockFlush.mockResolvedValue(undefined);
    mockResolve.mockResolvedValue(undefined);
    setSync('synced', 0, 0);
  });

  it.each([
    ['signed out', null],
    ['missing', undefined],
    ['blank', { id: '' }],
  ])('renders nothing for a %s user', async (_label, user) => {
    mockAuth.user = user;
    setSync('offline', 2, 1);
    const view = await renderBanner();

    expect(view.queryByText(/Offline/)).toBeNull();
    await act(async () => {
      await Promise.resolve();
    });
    expect(mockList).not.toHaveBeenCalled();
  });

  it('renders nothing when everything is synced', async () => {
    const view = await renderBanner();

    expect(view.queryByText(/waiting to sync/)).toBeNull();
    expect(view.queryByText('Retry sync')).toBeNull();
    expect(mockList).not.toHaveBeenCalled();
  });

  it.each([
    [0, 'Offline. 0 changes will sync when you reconnect.'],
    [1, 'Offline. 1 change will sync when you reconnect.'],
    [2, 'Offline. 2 changes will sync when you reconnect.'],
  ])('shows an offline message for %s pending changes', async (pendingCount, message) => {
    setSync('offline', pendingCount, 0);
    const view = await renderBanner();

    expect(view.getByText(message)).toBeTruthy();
    expect(view.getByRole('button', { name: 'Retry sync' })).toBeTruthy();
    expect(mockList).not.toHaveBeenCalled();
  });

  it('styles the banner from the theme', async () => {
    setSync('offline', 1, 0);
    const view = await renderBanner();
    const banner = view.getByText('Offline. 1 change will sync when you reconnect.').parent;

    expect(flatten(banner?.props.style)).toEqual({
      borderRadius: radii.md,
      padding: spacing.md,
      marginBottom: spacing.md,
      gap: spacing.xs,
      backgroundColor: lightTheme.colors.secondaryContainer,
    });

    const dark = await renderBanner(darkTheme);
    expect(
      flatten(
        dark.getByText('Offline. 1 change will sync when you reconnect.').parent?.props.style,
      ),
    ).toEqual(expect.objectContaining({ backgroundColor: darkTheme.colors.secondaryContainer }));
  });

  it('shows the syncing message and retries only while changes are pending', async () => {
    setSync('syncing', 0, 0);
    const view = await renderBanner();

    expect(view.getByText('Syncing pending changes…')).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Retry sync' })).toBeNull();

    await act(async () => {
      setSync('syncing', 2, 0);
    });

    expect(view.getByText('Syncing pending changes…')).toBeTruthy();
    await fireEvent.press(view.getByRole('button', { name: 'Retry sync' }));
    expect(mockFlush).toHaveBeenCalledWith('user-1');
  });

  it.each([
    [1, '1 change waiting to sync.'],
    [3, '3 changes waiting to sync.'],
  ])('shows %s queued changes while signed in and online', async (pendingCount, message) => {
    setSync('synced', pendingCount, 0);
    const view = await renderBanner();

    expect(view.getByText(message)).toBeTruthy();
    expect(view.getByRole('button', { name: 'Retry sync' })).toBeTruthy();
  });

  it.each([
    [1, '1 change conflict with the server and were not overwritten.'],
    [2, '2 changes conflict with the server and were not overwritten.'],
  ])('shows a conflict summary for %s conflicts', async (conflictCount, message) => {
    setSync('conflict', 0, conflictCount);
    const view = await renderBanner();

    expect(await view.findByText(message)).toBeTruthy();
    expect(view.queryByRole('button', { name: 'Retry sync' })).toBeNull();
    expect(mockList).toHaveBeenCalledWith('user-1');
  });

  it('lists conflict titles and keeps or discards them', async () => {
    const conflicts: PendingMutation[] = [
      pendingCreate(),
      pendingUpdate(),
      pendingDelete(),
      pendingCreate({
        id: 'pending-ok',
        status: 'pending',
        input: { ...input, title: 'Ignored' },
      }),
    ];
    mockList.mockResolvedValue(conflicts);
    setSync('conflict', 1, 3);
    const view = await renderBanner();

    expect(await view.findByText(/Lunch\s+could not be applied safely\./)).toBeTruthy();
    expect(view.getByText(/Rent\s+could not be applied safely\./)).toBeTruthy();
    expect(view.getByText(/Delete\s+could not be applied safely\./)).toBeTruthy();
    expect(view.queryByText(/Ignored/)).toBeNull();
    expect(view.getByRole('button', { name: 'Retry sync' })).toBeTruthy();

    const lunch = view.getByText(/Lunch\s+could not be applied safely\./);
    expect(flatten(lunch.parent?.props.style)).toEqual({ marginTop: spacing.sm });
    expect(hostStyle(lunch.parent?.children[1])).toEqual({
      flexDirection: 'row',
      gap: spacing.sm,
    });

    await fireEvent.press(view.getAllByRole('button', { name: 'Keep mine' })[0]);
    await waitFor(() => expect(mockResolve).toHaveBeenCalledWith('create-1', 'keep'));
    await waitFor(() => expect(mockInvalidate).toHaveBeenCalledWith(mockQueryClient));

    await fireEvent.press(view.getAllByRole('button', { name: 'Discard' })[1]);
    await waitFor(() => expect(mockResolve).toHaveBeenCalledWith('update-1', 'discard'));

    await fireEvent.press(view.getAllByRole('button', { name: 'Keep mine' })[2]);
    await waitFor(() => expect(mockResolve).toHaveBeenCalledWith('delete-1', 'keep'));
    expect(mockInvalidate).toHaveBeenCalledTimes(3);
  });

  it('hides stored conflicts when the conflict count returns to zero', async () => {
    mockList.mockResolvedValue([pendingCreate()]);
    setSync('conflict', 0, 1);
    const view = await renderBanner();
    expect(await view.findByText(/Lunch\s+could not be applied safely\./)).toBeTruthy();

    await act(async () => {
      setSync('offline', 2, 0);
    });

    expect(view.queryByText(/Lunch\s+could not be applied safely\./)).toBeNull();
    expect(view.getByText('Offline. 2 changes will sync when you reconnect.')).toBeTruthy();
  });

  it('loads conflicts again when the user or phase changes', async () => {
    mockList.mockResolvedValue([pendingCreate()]);
    setSync('conflict', 0, 1);
    const view = await renderBanner();
    await view.findByText(/Lunch/);
    expect(mockList).toHaveBeenCalledTimes(1);

    mockAuth.user = { id: 'user-2' };
    await view.rerender(
      <PaperProvider theme={lightTheme}>
        <SyncStatusBanner />
      </PaperProvider>,
    );
    await waitFor(() => expect(mockList).toHaveBeenCalledWith('user-2'));

    await act(async () => {
      setSync('syncing', 0, 1);
    });
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(3));
    expect(view.getByText('Syncing pending changes…')).toBeTruthy();
  });

  it('ignores conflict results that arrive after the banner unmounts', async () => {
    let resolveList: (items: PendingMutation[]) => void = () => undefined;
    mockList.mockReturnValue(
      new Promise<PendingMutation[]>((resolve) => {
        resolveList = resolve;
      }),
    );
    setSync('conflict', 0, 1);
    const view = await renderBanner();
    await view.unmount();

    await act(async () => {
      resolveList([pendingCreate()]);
      await Promise.resolve();
    });

    expect(mockList).toHaveBeenCalledWith('user-1');
  });
});
