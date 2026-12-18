import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { render } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';

import { DashboardGreeting } from '@/features/dashboard/components/DashboardGreeting';
import { lightTheme, spacing } from '@/theme';

function flatten(style: unknown) {
  return StyleSheet.flatten(style as StyleProp<ViewStyle>);
}

async function renderGreeting(displayName: string, subtitle?: string) {
  return render(
    <PaperProvider theme={lightTheme}>
      <DashboardGreeting displayName={displayName} subtitle={subtitle} />
    </PaperProvider>,
  );
}

describe('DashboardGreeting', () => {
  const getHours = jest.spyOn(Date.prototype, 'getHours');

  afterEach(() => {
    getHours.mockReset();
  });

  afterAll(() => {
    getHours.mockRestore();
  });

  it.each([
    [0, 'Good morning'],
    [11, 'Good morning'],
    [12, 'Good afternoon'],
    [17, 'Good afternoon'],
    [18, 'Good evening'],
    [23, 'Good evening'],
  ])('greets %i:00 with %s', async (hour, greeting) => {
    getHours.mockReturnValue(hour);
    const view = await renderGreeting('Ahmad Ali', 'December 2026');

    expect(view.getByText(greeting)).toBeTruthy();
    expect(flatten(view.getByText(greeting).props.style)).toEqual(
      expect.objectContaining({ color: lightTheme.colors.onSurfaceVariant }),
    );
  });

  it('shows the first name, initials, and subtitle', async () => {
    getHours.mockReturnValue(9);
    const view = await renderGreeting('  ahmad   bin   ali  ', 'December 2026');

    expect(view.getByText('ahmad')).toBeTruthy();
    expect(view.getByText('ahmad').props.numberOfLines).toBe(1);
    expect(flatten(view.getByText('ahmad').props.style)).toEqual(
      expect.objectContaining({ marginTop: spacing.xs / 2 }),
    );
    expect(view.getByText('December 2026')).toBeTruthy();
    expect(flatten(view.getByText('December 2026').props.style)).toEqual(
      expect.objectContaining({ color: lightTheme.colors.onSurfaceVariant }),
    );

    const name = view.getByText('ahmad');
    expect(flatten(name.parent?.props.style)).toEqual({ flex: 1, gap: spacing.xs / 2 });
    expect(flatten(name.parent?.parent?.props.style)).toEqual({
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.lg,
      marginBottom: spacing.xxl,
    });

    const avatar = view.getByLabelText('  ahmad   bin   ali   avatar');
    expect(view.getByText('AB')).toBeTruthy();
    expect(flatten(view.getByText('AB').props.style)).toEqual(
      expect.objectContaining({ color: lightTheme.colors.onPrimary }),
    );
    expect(flatten(avatar.props.style)).toEqual(
      expect.objectContaining({
        width: 52,
        height: 52,
        borderRadius: 26,
        backgroundColor: lightTheme.colors.primary,
      }),
    );
  });

  it('uses one initial for a single name', async () => {
    getHours.mockReturnValue(15);
    const view = await renderGreeting('moneymate');

    expect(view.getByText('moneymate')).toBeTruthy();
    expect(view.getByText('M')).toBeTruthy();
    expect(view.getByLabelText('moneymate avatar')).toBeTruthy();
    expect(view.queryByText('December 2026')).toBeNull();
  });

  it.each(['', '   '])('falls back when the name is blank (%j)', async (displayName) => {
    getHours.mockReturnValue(20);
    const view = await renderGreeting(displayName, '');

    expect(view.getByText('there')).toBeTruthy();
    expect(view.getByText('M')).toBeTruthy();
    expect(view.getByText('Good evening')).toBeTruthy();
    expect(view.getByLabelText(`${displayName} avatar`)).toBeTruthy();
    expect(view.queryByText('December 2026')).toBeNull();
  });

  it('keeps a blank subtitle visible', async () => {
    getHours.mockReturnValue(8);
    const view = await renderGreeting('Mary Jane Doe', ' ');

    expect(view.getByText('Mary')).toBeTruthy();
    expect(view.getByText('MJ')).toBeTruthy();
    expect(view.getByText(' ')).toBeTruthy();
  });
});
