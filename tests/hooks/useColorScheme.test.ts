import { renderHook } from '@testing-library/react-native';

import { useColorScheme as useNativeColorScheme } from '@/hooks/useColorScheme';
import { useColorScheme as useWebColorScheme } from '@/hooks/useColorScheme.web';

const mockScheme: { current: 'light' | 'dark' | null } = { current: 'light' };

jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockScheme.current,
}));

const hooks = [
  ['native', useNativeColorScheme],
  ['web', useWebColorScheme],
] as const;

describe.each(hooks)('useColorScheme on %s', (_platform, useColorScheme) => {
  beforeEach(() => {
    mockScheme.current = 'light';
  });

  it.each([
    ['dark', 'dark'],
    ['light', 'light'],
    ['null', 'light'],
  ] as const)('maps a %s platform scheme to %s', async (platform, expected) => {
    mockScheme.current = platform === 'null' ? null : platform;
    const hook = await renderHook(() => useColorScheme());

    expect(hook.result.current).toBe(expected);
  });

  it('updates when the platform scheme changes', async () => {
    const hook = await renderHook(() => useColorScheme());

    mockScheme.current = 'dark';
    await hook.rerender(undefined);

    expect(hook.result.current).toBe('dark');
  });
});
