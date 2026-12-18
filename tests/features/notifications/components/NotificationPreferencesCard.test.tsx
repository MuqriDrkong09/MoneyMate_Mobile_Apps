import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PaperProvider, type MD3Theme } from 'react-native-paper';

import { NotificationPreferencesCard } from '@/features/notifications/components/NotificationPreferencesCard';
import { notificationQueryKeys } from '@/features/notifications/services/notificationService';
import type { NotificationPreferences } from '@/features/notifications/types';
import { darkTheme, lightTheme, radii, spacing } from '@/theme';

const mockUseQuery = jest.fn();
const mockUseMutation = jest.fn();
const mockSetQueryData = jest.fn();
const mockMutate = jest.fn();
const mockGet = jest.fn();
const mockUpdate = jest.fn();
const mockAuthState: { user: { id: string } | null | undefined } = { user: { id: 'user-1' } };

jest.mock('@tanstack/react-query', () => ({
  useQuery: (options: unknown) => mockUseQuery(options),
  useMutation: (options: unknown) => mockUseMutation(options),
  useQueryClient: () => ({ setQueryData: mockSetQueryData }),
}));

jest.mock('@/features/auth', () => ({
  useAuth: () => mockAuthState,
}));

jest.mock('@/features/notifications/services/notificationService', () => {
  const actual = jest.requireActual('@/features/notifications/services/notificationService');
  return {
    ...actual,
    getNotificationPreferences: (...args: unknown[]) => mockGet(...args),
    updateNotificationPreferences: (...args: unknown[]) => mockUpdate(...args),
  };
});

type QueryOptions = {
  queryKey: readonly unknown[];
  queryFn: () => Promise<unknown>;
  enabled: boolean;
};

type MutationOptions = {
  mutationFn: (preferences: NotificationPreferences) => Promise<unknown>;
  onSuccess: (preferences: NotificationPreferences) => void;
};

function lastQuery(): QueryOptions {
  return mockUseQuery.mock.lastCall?.[0] as QueryOptions;
}

function lastMutation(): MutationOptions {
  return mockUseMutation.mock.lastCall?.[0] as MutationOptions;
}

function preferences(overrides: Partial<NotificationPreferences> = {}): NotificationPreferences {
  return {
    budget_alerts: true,
    recurring_reminders: false,
    monthly_summary: true,
    ...overrides,
  };
}

function flatten(style: unknown) {
  return StyleSheet.flatten(style as StyleProp<ViewStyle>);
}

async function renderCard(theme: MD3Theme = lightTheme) {
  return render(
    <PaperProvider theme={theme}>
      <NotificationPreferencesCard />
    </PaperProvider>,
  );
}

describe('NotificationPreferencesCard', () => {
  beforeEach(() => {
    mockAuthState.user = { id: 'user-1' };
    mockUseQuery.mockReset();
    mockUseMutation.mockReset();
    mockSetQueryData.mockReset();
    mockMutate.mockReset();
    mockGet.mockReset();
    mockUpdate.mockReset();
    mockUseQuery.mockReturnValue({ data: preferences() });
    mockUseMutation.mockReturnValue({ isPending: false, mutate: mockMutate });
  });

  it.each([
    ['no row', undefined],
    ['a null row', null],
  ])('renders nothing when preferences are %s', async (_label, data) => {
    mockUseQuery.mockReturnValue({ data });
    const view = await renderCard();

    expect(view.queryByText('Notifications')).toBeNull();
    expect(view.queryAllByRole('switch')).toHaveLength(0);
    expect(lastQuery().enabled).toBe(true);
    expect(lastQuery().queryKey).toEqual(notificationQueryKeys.detail('user-1'));
  });

  it.each([
    ['signed out', null],
    ['missing', undefined],
    ['blank', { id: '' }],
  ])('loads preferences for a %s user without enabling the query', async (_label, user) => {
    mockAuthState.user = user;
    mockUseQuery.mockReturnValue({ data: undefined });
    await renderCard();

    expect(lastQuery().enabled).toBe(false);
    expect(lastQuery().queryKey).toEqual(notificationQueryKeys.detail(''));
    await lastQuery().queryFn();
    expect(mockGet).toHaveBeenCalledWith('');

    const saved = preferences({ monthly_summary: false });
    await lastMutation().mutationFn(saved);
    expect(mockUpdate).toHaveBeenCalledWith('', saved);
    lastMutation().onSuccess(saved);
    expect(mockSetQueryData).toHaveBeenCalledWith(notificationQueryKeys.detail(''), saved);
  });

  it('shows each preference and writes a toggle back to the cache', async () => {
    const data = preferences();
    mockUseQuery.mockReturnValue({ data });
    const view = await renderCard();

    expect(view.getByText('Notifications')).toBeTruthy();
    expect(view.getByText('Budget alerts')).toBeTruthy();
    expect(view.getByText('Approaching a limit or exceeding a budget')).toBeTruthy();
    expect(view.getByText('Recurring expenses')).toBeTruthy();
    expect(view.getByText('Reminders for upcoming scheduled expenses')).toBeTruthy();
    expect(view.getByText('Monthly summary')).toBeTruthy();
    expect(view.getByText('A summary of the previous month')).toBeTruthy();

    const card = view.getByText('Notifications').parent;
    expect(flatten(card?.props.style)).toEqual({
      borderRadius: radii.lg,
      padding: spacing.lg,
      marginBottom: spacing.lg,
      gap: spacing.md,
      backgroundColor: lightTheme.colors.elevation.level1,
    });

    const budgetLabel = view.getByText('Budget alerts');
    expect(flatten(budgetLabel.parent?.props.style)).toEqual({ flex: 1 });
    expect(flatten(budgetLabel.parent?.parent?.props.style)).toEqual({
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
    });
    expect(
      flatten(view.getByText('Approaching a limit or exceeding a budget').props.style),
    ).toEqual(expect.objectContaining({ color: lightTheme.colors.onSurfaceVariant }));

    const switches = view.getAllByRole('switch');
    expect(switches.map((item) => item.props.value)).toEqual([true, false, true]);
    expect(switches.every((item) => item.props.disabled === false)).toBe(true);

    await fireEvent(switches[0], 'valueChange', false);
    await fireEvent(switches[1], 'valueChange', true);
    await fireEvent(switches[2], 'valueChange', false);

    expect(mockMutate).toHaveBeenNthCalledWith(1, { ...data, budget_alerts: false });
    expect(mockMutate).toHaveBeenNthCalledWith(2, { ...data, recurring_reminders: true });
    expect(mockMutate).toHaveBeenNthCalledWith(3, { ...data, monthly_summary: false });
    expect(mockMutate.mock.calls[0][0]).not.toBe(data);
    expect(data).toEqual(preferences());

    const saved = preferences({ budget_alerts: false });
    await lastMutation().mutationFn(saved);
    expect(mockUpdate).toHaveBeenCalledWith('user-1', saved);
    lastMutation().onSuccess(saved);
    expect(mockSetQueryData).toHaveBeenCalledWith(notificationQueryKeys.detail('user-1'), saved);

    await lastQuery().queryFn();
    expect(mockGet).toHaveBeenCalledWith('user-1');
  });

  it('follows a changed user id', async () => {
    const view = await renderCard();
    expect(lastQuery().queryKey).toEqual(notificationQueryKeys.detail('user-1'));

    mockAuthState.user = { id: 'user-2' };
    await view.rerender(
      <PaperProvider theme={lightTheme}>
        <NotificationPreferencesCard />
      </PaperProvider>,
    );

    expect(lastQuery().enabled).toBe(true);
    expect(lastQuery().queryKey).toEqual(notificationQueryKeys.detail('user-2'));
    await lastQuery().queryFn();
    expect(mockGet).toHaveBeenCalledWith('user-2');

    const saved = preferences();
    await lastMutation().mutationFn(saved);
    expect(mockUpdate).toHaveBeenCalledWith('user-2', saved);
    lastMutation().onSuccess(saved);
    expect(mockSetQueryData).toHaveBeenCalledWith(notificationQueryKeys.detail('user-2'), saved);
  });

  it('disables every switch while a save is pending', async () => {
    mockUseMutation.mockReturnValue({ isPending: true, mutate: mockMutate });
    const view = await renderCard();
    const switches = view.getAllByRole('switch');

    expect(switches).toHaveLength(3);
    expect(switches.every((item) => item.props.disabled === true)).toBe(true);
    expect(switches.every((item) => item.props.onValueChange == null)).toBe(true);
    expect(switches.map((item) => item.props.value)).toEqual([true, false, true]);
  });

  it('uses the dark surface colors', async () => {
    const view = await renderCard(darkTheme);

    expect(flatten(view.getByText('Notifications').parent?.props.style)).toEqual(
      expect.objectContaining({ backgroundColor: darkTheme.colors.elevation.level1 }),
    );
    expect(flatten(view.getByText('A summary of the previous month').props.style)).toEqual(
      expect.objectContaining({ color: darkTheme.colors.onSurfaceVariant }),
    );
  });
});
