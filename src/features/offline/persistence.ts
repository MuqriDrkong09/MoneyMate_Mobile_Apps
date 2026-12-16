import AsyncStorage from '@react-native-async-storage/async-storage';

import type { DashboardSummary } from '@/features/dashboard/types';
import type { CreateTransactionInput, MoneyTransaction } from '@/features/transactions/types';

const CACHE_PREFIX = 'moneymate.cache.v1';
const QUEUE_KEY = 'moneymate.sync.queue.v1';

export interface PendingCreate {
  kind: 'create';
  id: string;
  userId: string;
  clientId: string;
  input: CreateTransactionInput;
  attempts: number;
  lastError: string | null;
  status: 'pending' | 'conflict';
  createdAt: string;
}

export interface PendingUpdate {
  kind: 'update';
  id: string;
  userId: string;
  transactionId: string;
  baseUpdatedAt: string;
  input: CreateTransactionInput;
  attempts: number;
  lastError: string | null;
  status: 'pending' | 'conflict';
  createdAt: string;
}

export interface PendingDelete {
  kind: 'delete';
  id: string;
  userId: string;
  transactionId: string;
  baseUpdatedAt: string;
  attempts: number;
  lastError: string | null;
  status: 'pending' | 'conflict';
  createdAt: string;
}

export type PendingMutation = PendingCreate | PendingUpdate | PendingDelete;

async function readQueue(): Promise<PendingMutation[]> {
  const raw = await AsyncStorage.getItem(QUEUE_KEY);
  if (!raw) {
    return [];
  }
  const parsed = JSON.parse(raw) as PendingMutation[];
  return Array.isArray(parsed) ? parsed : [];
}

async function writeQueue(items: PendingMutation[]) {
  await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(items));
}

export async function listPendingMutations(userId?: string): Promise<PendingMutation[]> {
  const items = await readQueue();
  return userId ? items.filter((item) => item.userId === userId) : items;
}

export async function enqueueMutation(mutation: PendingMutation) {
  const items = await readQueue();
  const withoutDuplicate = items.filter((item) => item.id !== mutation.id);
  await writeQueue([mutation, ...withoutDuplicate]);
}

export async function replaceMutation(id: string, next: PendingMutation) {
  const items = await readQueue();
  await writeQueue(items.map((item) => (item.id === id ? next : item)));
}

export async function removeMutation(id: string) {
  const items = await readQueue();
  await writeQueue(items.filter((item) => item.id !== id));
}

export async function saveTransactionCache(userId: string, transactions: MoneyTransaction[]) {
  await AsyncStorage.setItem(
    `${CACHE_PREFIX}.transactions.${userId}`,
    JSON.stringify({ savedAt: new Date().toISOString(), transactions }),
  );
}

export async function readTransactionCache(userId: string): Promise<MoneyTransaction[] | null> {
  const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}.transactions.${userId}`);
  if (!raw) {
    return null;
  }
  const parsed = JSON.parse(raw) as { transactions?: MoneyTransaction[] };
  return parsed.transactions ?? null;
}

export async function saveDashboardCache(
  userId: string,
  monthKey: string,
  summary: DashboardSummary,
) {
  await AsyncStorage.setItem(
    `${CACHE_PREFIX}.dashboard.${userId}.${monthKey}`,
    JSON.stringify({ savedAt: new Date().toISOString(), summary }),
  );
}

export async function readDashboardCache(
  userId: string,
  monthKey: string,
): Promise<DashboardSummary | null> {
  const raw = await AsyncStorage.getItem(`${CACHE_PREFIX}.dashboard.${userId}.${monthKey}`);
  if (!raw) {
    return null;
  }
  const parsed = JSON.parse(raw) as { summary?: DashboardSummary };
  return parsed.summary ?? null;
}
