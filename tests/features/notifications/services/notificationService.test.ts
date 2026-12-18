import { Platform } from 'react-native';

import { AndroidImportance } from 'expo-notifications';

import {
  defaultNotificationPreferences,
  type NotificationPreferences,
} from '@/features/notifications/types';
import {
  deliverMyNotifications,
  getNotificationPreferences,
  notificationQueryKeys,
  registerPushToken,
  updateNotificationPreferences,
} from '@/features/notifications/services/notificationService';
import { AppError } from '@/utils/errors';

const mockFrom = jest.fn();
const mockRpc = jest.fn();
const mockSchedule = jest.fn();
const mockSetChannel = jest.fn();
const mockGetPermissions = jest.fn();
const mockRequestPermissions = jest.fn();
const mockGetToken = jest.fn();
const mockConstants: {
  expoConfig?: { extra?: { eas?: { projectId?: string } } };
  easConfig?: { projectId?: string };
} = {};

let platformOs: typeof Platform.OS = 'ios';

jest.mock('@/services/supabase/client', () => ({
  supabase: {
    from: (table: string) => mockFrom(table),
    rpc: (fn: string) => mockRpc(fn),
  },
}));

jest.mock('expo-notifications', () => ({
  scheduleNotificationAsync: (...args: unknown[]) => mockSchedule(...args),
  setNotificationChannelAsync: (...args: unknown[]) => mockSetChannel(...args),
  getPermissionsAsync: (...args: unknown[]) => mockGetPermissions(...args),
  requestPermissionsAsync: (...args: unknown[]) => mockRequestPermissions(...args),
  getExpoPushTokenAsync: (...args: unknown[]) => mockGetToken(...args),
  AndroidImportance: { DEFAULT: 5 },
}));

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: mockConstants,
}));

type Outcome = { data: unknown; error: unknown } | { reject: unknown };

type Step = { table: string; method: string; args: unknown[] };

const steps: Step[] = [];
const queues = new Map<string, Outcome[]>();

function queue(key: string, outcome: Outcome) {
  const list = queues.get(key) ?? [];
  list.push(outcome);
  queues.set(key, list);
}

function finish(key: string) {
  const next = queues.get(key)?.shift();
  if (next && 'reject' in next) {
    return Promise.reject(next.reject);
  }
  return Promise.resolve(next ?? { data: null, error: null });
}

function createBuilder(table: string) {
  const builder: Record<string, (...args: unknown[]) => unknown> = {};
  for (const method of ['select', 'eq', 'order', 'update', 'upsert', 'is']) {
    builder[method] = (...args: unknown[]) => {
      steps.push({ table, method, args });
      return builder;
    };
  }
  for (const method of ['maybeSingle', 'single', 'limit']) {
    builder[method] = (...args: unknown[]) => {
      steps.push({ table, method, args });
      return finish(table);
    };
  }
  builder.then = ((resolve: (value: unknown) => unknown, reject?: (reason: unknown) => unknown) =>
    finish(table).then(resolve, reject)) as (...args: unknown[]) => unknown;
  return builder;
}

function methods(table: string) {
  return steps.filter((step) => step.table === table).map((step) => step.method);
}

function args(table: string, method: string) {
  return steps
    .filter((step) => step.table === table && step.method === method)
    .map((step) => step.args);
}

async function rejection(promise: Promise<unknown>): Promise<AppError> {
  try {
    await promise;
  } catch (error) {
    return error as AppError;
  }
  throw new Error('Expected the promise to reject');
}

const preferences: NotificationPreferences = {
  budget_alerts: false,
  recurring_reminders: true,
  monthly_summary: false,
};

const outboxRows = [
  { id: 'n1', title: 'Budget', body: 'Food is at 90%' },
  { id: 'n2', title: 'Rent', body: 'Due tomorrow' },
];

describe('notificationService', () => {
  const originalOs = Platform.OS;

  beforeEach(() => {
    platformOs = 'ios';
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => platformOs });
    steps.length = 0;
    queues.clear();
    delete mockConstants.expoConfig;
    delete mockConstants.easConfig;
    mockFrom.mockReset();
    mockRpc.mockReset();
    mockSchedule.mockReset();
    mockSetChannel.mockReset();
    mockGetPermissions.mockReset();
    mockRequestPermissions.mockReset();
    mockGetToken.mockReset();
    mockFrom.mockImplementation((table: string) => {
      steps.push({ table, method: 'from', args: [table] });
      return createBuilder(table);
    });
    mockRpc.mockImplementation((fn: string) => {
      steps.push({ table: fn, method: 'rpc', args: [] });
      return finish(`rpc:${fn}`);
    });
    mockSchedule.mockResolvedValue(undefined);
    mockSetChannel.mockResolvedValue(undefined);
    mockGetPermissions.mockResolvedValue({ status: 'granted' });
    mockRequestPermissions.mockResolvedValue({ status: 'granted' });
    mockGetToken.mockResolvedValue({ data: 'ExponentPushToken[abc]' });
  });

  afterAll(() => {
    Object.defineProperty(Platform, 'OS', { configurable: true, get: () => originalOs });
  });

  describe('notificationQueryKeys', () => {
    it('builds a stable list key and a fresh detail key', () => {
      expect(notificationQueryKeys.all).toEqual(['notification-preferences']);
      expect(notificationQueryKeys.all).toBe(notificationQueryKeys.all);

      const first = notificationQueryKeys.detail('user-1');
      const second = notificationQueryKeys.detail('user-1');

      expect(first).toEqual(['notification-preferences', 'user-1']);
      expect(second).toEqual(first);
      expect(second).not.toBe(first);
      expect(notificationQueryKeys.detail('')).toEqual(['notification-preferences', '']);
    });
  });

  describe('getNotificationPreferences', () => {
    it('returns the saved row for the user', async () => {
      queue('notification_preferences', { data: preferences, error: null });

      await expect(getNotificationPreferences('user-1')).resolves.toBe(preferences);

      expect(methods('notification_preferences')).toEqual(['from', 'select', 'eq', 'maybeSingle']);
      expect(args('notification_preferences', 'select')).toEqual([
        ['budget_alerts, recurring_reminders, monthly_summary'],
      ]);
      expect(args('notification_preferences', 'eq')).toEqual([['user_id', 'user-1']]);
    });

    it.each([
      ['null', null],
      ['undefined', undefined],
    ])('returns the shared defaults when the row is %s', async (_label, data) => {
      queue('notification_preferences', { data, error: null });

      await expect(getNotificationPreferences('')).resolves.toBe(defaultNotificationPreferences);
      expect(args('notification_preferences', 'eq')).toEqual([['user_id', '']]);
    });

    it('throws the load fallback when the query fails', async () => {
      queue('notification_preferences', { data: preferences, error: { message: 'timeout' } });

      const error = await rejection(getNotificationPreferences('user-1'));

      expect(error).toBeInstanceOf(AppError);
      expect(error.message).toBe('Unable to load notification settings.');
      expect(error.code).toBeUndefined();
    });

    it('keeps a mapped database error', async () => {
      queue('notification_preferences', {
        data: null,
        error: { code: '42501', message: 'permission denied' },
      });

      const error = await rejection(getNotificationPreferences('user-1'));

      expect(error.message).toBe('You do not have permission to do that.');
      expect(error.code).toBe('DB_FORBIDDEN');
    });
  });

  describe('updateNotificationPreferences', () => {
    it('upserts the preferences and returns the saved row', async () => {
      queue('notification_preferences', { data: preferences, error: null });

      await expect(updateNotificationPreferences('user-1', preferences)).resolves.toBe(preferences);

      expect(methods('notification_preferences')).toEqual(['from', 'upsert', 'select', 'single']);
      expect(args('notification_preferences', 'upsert')).toEqual([
        [{ user_id: 'user-1', ...preferences }],
      ]);
      expect(args('notification_preferences', 'select')).toEqual([
        ['budget_alerts, recurring_reminders, monthly_summary'],
      ]);
    });

    it('throws the update fallback when the save fails', async () => {
      queue('notification_preferences', { data: null, error: { message: 'timeout' } });

      const error = await rejection(updateNotificationPreferences('user-1', preferences));

      expect(error).toBeInstanceOf(AppError);
      expect(error.message).toBe('Unable to update notification settings.');
      expect(error.code).toBeUndefined();
    });
  });

  describe('deliverMyNotifications', () => {
    it('stops when preparing the outbox fails', async () => {
      queue('rpc:enqueue_my_finance_notifications', {
        data: null,
        error: { message: 'timeout' },
      });

      const error = await rejection(deliverMyNotifications());

      expect(error).toBeInstanceOf(AppError);
      expect(error.message).toBe('Unable to prepare notifications.');
      expect(error.code).toBeUndefined();
      expect(mockFrom).not.toHaveBeenCalled();
      expect(mockSchedule).not.toHaveBeenCalled();
    });

    it('continues when the enqueue function is missing and sends each pending notification', async () => {
      const iso = '2026-12-18T03:04:05.000Z';
      const toIso = jest.spyOn(Date.prototype, 'toISOString').mockReturnValue(iso);
      queue('rpc:enqueue_my_finance_notifications', {
        data: null,
        error: { code: 'PGRST202', message: 'Could not find the function' },
      });
      queue('notification_outbox', { data: outboxRows, error: null });

      await expect(deliverMyNotifications()).resolves.toBeUndefined();

      expect(methods('enqueue_my_finance_notifications')).toEqual(['rpc']);
      expect(methods('notification_outbox')).toEqual([
        'from',
        'select',
        'is',
        'order',
        'limit',
        'from',
        'update',
        'eq',
        'is',
        'from',
        'update',
        'eq',
        'is',
      ]);
      expect(args('notification_outbox', 'select')).toEqual([['id, title, body']]);
      expect(args('notification_outbox', 'is')).toEqual([
        ['sent_at', null],
        ['sent_at', null],
        ['sent_at', null],
      ]);
      expect(args('notification_outbox', 'order')).toEqual([['created_at', { ascending: true }]]);
      expect(args('notification_outbox', 'limit')).toEqual([[10]]);
      expect(args('notification_outbox', 'eq')).toEqual([
        ['id', 'n1'],
        ['id', 'n2'],
      ]);
      expect(args('notification_outbox', 'update')).toEqual([
        [{ sent_at: iso }],
        [{ sent_at: iso }],
      ]);
      expect(mockSchedule).toHaveBeenNthCalledWith(1, {
        content: { title: 'Budget', body: 'Food is at 90%' },
        trigger: null,
      });
      expect(mockSchedule).toHaveBeenNthCalledWith(2, {
        content: { title: 'Rent', body: 'Due tomorrow' },
        trigger: null,
      });
      expect(mockSchedule.mock.invocationCallOrder[0]).toBeGreaterThan(
        mockFrom.mock.invocationCallOrder[0],
      );
      expect(mockFrom.mock.invocationCallOrder[1]).toBeGreaterThan(
        mockSchedule.mock.invocationCallOrder[0],
      );
      expect(mockSchedule.mock.invocationCallOrder[1]).toBeGreaterThan(
        mockFrom.mock.invocationCallOrder[1],
      );
      toIso.mockRestore();
    });

    it('reads the outbox when enqueue succeeds', async () => {
      queue('rpc:enqueue_my_finance_notifications', { data: null, error: null });
      queue('notification_outbox', { data: [], error: null });

      await expect(deliverMyNotifications()).resolves.toBeUndefined();

      expect(mockFrom).toHaveBeenCalledWith('notification_outbox');
      expect(mockSchedule).not.toHaveBeenCalled();
    });

    it.each([
      ['missing', null],
      ['undefined', undefined],
    ])('returns when the outbox data is %s', async (_label, data) => {
      queue('notification_outbox', { data, error: null });

      await expect(deliverMyNotifications()).resolves.toBeUndefined();
      expect(mockSchedule).not.toHaveBeenCalled();
    });

    it('returns when the outbox query fails', async () => {
      queue('notification_outbox', {
        data: outboxRows,
        error: { message: 'outbox down' },
      });

      await expect(deliverMyNotifications()).resolves.toBeUndefined();
      expect(mockSchedule).not.toHaveBeenCalled();
      expect(args('notification_outbox', 'update')).toEqual([]);
    });

    it('returns on the web without scheduling', async () => {
      platformOs = 'web';
      queue('notification_outbox', { data: outboxRows, error: null });

      await expect(deliverMyNotifications()).resolves.toBeUndefined();
      expect(mockSchedule).not.toHaveBeenCalled();
      expect(args('notification_outbox', 'update')).toEqual([]);
    });

    it('rejects when scheduling a notification fails and leaves the rest unsent', async () => {
      queue('notification_outbox', { data: outboxRows, error: null });
      mockSchedule.mockRejectedValueOnce(new Error('schedule failed'));

      await expect(deliverMyNotifications()).rejects.toThrow('schedule failed');
      expect(mockSchedule).toHaveBeenCalledTimes(1);
      expect(args('notification_outbox', 'update')).toEqual([]);
    });

    it('rejects when marking a notification sent fails', async () => {
      queue('notification_outbox', { data: outboxRows, error: null });
      queue('notification_outbox', { reject: new Error('update failed') });

      await expect(deliverMyNotifications()).rejects.toThrow('update failed');
      expect(mockSchedule).toHaveBeenCalledTimes(1);
    });
  });

  describe('registerPushToken', () => {
    it('does nothing on the web', async () => {
      platformOs = 'web';

      await expect(registerPushToken('user-1')).resolves.toBeUndefined();

      expect(mockGetPermissions).not.toHaveBeenCalled();
      expect(mockSetChannel).not.toHaveBeenCalled();
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('registers an ios token from the expo config without requesting permission again', async () => {
      mockConstants.expoConfig = { extra: { eas: { projectId: 'project-1' } } };
      mockConstants.easConfig = { projectId: 'ignored' };

      await expect(registerPushToken('user-1')).resolves.toBeUndefined();

      expect(mockSetChannel).not.toHaveBeenCalled();
      expect(mockGetPermissions).toHaveBeenCalledTimes(1);
      expect(mockRequestPermissions).not.toHaveBeenCalled();
      expect(mockGetToken).toHaveBeenCalledWith({ projectId: 'project-1' });
      expect(methods('push_tokens')).toEqual(['from', 'upsert']);
      expect(args('push_tokens', 'upsert')).toEqual([
        [
          { user_id: 'user-1', token: 'ExponentPushToken[abc]', platform: 'ios' },
          { onConflict: 'user_id,token' },
        ],
      ]);
    });

    it('creates the android channel and requests permission when it is not granted yet', async () => {
      platformOs = 'android';
      mockGetPermissions.mockResolvedValue({ status: 'undetermined' });
      mockConstants.easConfig = { projectId: 'project-android' };

      await expect(registerPushToken('user-2')).resolves.toBeUndefined();

      expect(mockSetChannel).toHaveBeenCalledWith('finance', {
        name: 'Finance alerts',
        importance: AndroidImportance.DEFAULT,
      });
      expect(mockSetChannel.mock.invocationCallOrder[0]).toBeLessThan(
        mockGetPermissions.mock.invocationCallOrder[0],
      );
      expect(mockRequestPermissions).toHaveBeenCalledTimes(1);
      expect(mockGetToken).toHaveBeenCalledWith({ projectId: 'project-android' });
      expect(args('push_tokens', 'upsert')[0][0]).toEqual(
        expect.objectContaining({ user_id: 'user-2', platform: 'android' }),
      );
    });

    it.each([
      ['extra is missing', { extra: undefined }],
      ['eas is missing', { extra: {} }],
      ['the expo project id is missing', { extra: { eas: {} } }],
    ])('uses the eas project id when %s', async (_label, expoConfig) => {
      mockConstants.expoConfig = expoConfig;
      mockConstants.easConfig = { projectId: 'project-eas' };

      await registerPushToken('user-1');

      expect(mockGetToken).toHaveBeenCalledWith({ projectId: 'project-eas' });
    });

    it('returns when permission is denied', async () => {
      mockGetPermissions.mockResolvedValue({ status: 'denied' });
      mockRequestPermissions.mockResolvedValue({ status: 'denied' });
      mockConstants.expoConfig = { extra: { eas: { projectId: 'project-1' } } };

      await expect(registerPushToken('user-1')).resolves.toBeUndefined();

      expect(mockRequestPermissions).toHaveBeenCalledTimes(1);
      expect(mockGetToken).not.toHaveBeenCalled();
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it.each([
      ['the project id is missing', undefined, undefined],
      ['the eas project id is blank', undefined, ''],
      ['the expo project id is blank', '', 'project-eas'],
      ['the project id is local', 'moneymate-local', 'project-eas'],
    ])('does not register a token when %s', async (_label, expoProjectId, easProjectId) => {
      mockConstants.expoConfig =
        expoProjectId === undefined ? undefined : { extra: { eas: { projectId: expoProjectId } } };
      mockConstants.easConfig =
        easProjectId === undefined ? undefined : { projectId: easProjectId };

      await expect(registerPushToken('user-1')).resolves.toBeUndefined();

      expect(mockGetToken).not.toHaveBeenCalled();
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('ignores a failure while reading permissions', async () => {
      mockGetPermissions.mockRejectedValue(new Error('permission failed'));

      await expect(registerPushToken('user-1')).resolves.toBeUndefined();
      expect(mockGetToken).not.toHaveBeenCalled();
    });

    it('ignores a failure while creating the android channel', async () => {
      platformOs = 'android';
      mockSetChannel.mockRejectedValue(new Error('channel failed'));

      await expect(registerPushToken('user-1')).resolves.toBeUndefined();
      expect(mockGetPermissions).not.toHaveBeenCalled();
    });

    it('ignores a failure while reading the push token', async () => {
      mockConstants.expoConfig = { extra: { eas: { projectId: 'project-1' } } };
      mockGetToken.mockRejectedValue(new Error('token failed'));

      await expect(registerPushToken('user-1')).resolves.toBeUndefined();
      expect(mockFrom).not.toHaveBeenCalled();
    });

    it('ignores a failure while saving the push token', async () => {
      mockConstants.expoConfig = { extra: { eas: { projectId: 'project-1' } } };
      queue('push_tokens', { reject: new Error('save failed') });

      await expect(registerPushToken('user-1')).resolves.toBeUndefined();
      expect(mockGetToken).toHaveBeenCalledTimes(1);
      expect(methods('push_tokens')).toEqual(['from', 'upsert']);
    });
  });
});
