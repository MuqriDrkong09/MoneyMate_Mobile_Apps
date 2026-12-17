import { renderHook } from '@testing-library/react-native';

import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { spacing } from '@/theme';

const mockWindow = { width: 390, height: 844 };

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({
    width: mockWindow.width,
    height: mockWindow.height,
    scale: 1,
    fontScale: 1,
  }),
}));

describe('useResponsiveLayout', () => {
  beforeEach(() => {
    mockWindow.width = 390;
    mockWindow.height = 844;
  });

  it.each([
    ['a narrow window', 0, 640, true, 0, spacing.xl, spacing.xxl],
    ['a phone just below the compact limit', 599, 800, true, 599, spacing.xl, spacing.xxl],
    ['the compact limit', 600, 800, false, 600, spacing.xxxl, spacing.xxxl],
    ['a window below the content cap', 719, 900, false, 719, spacing.xxxl, spacing.xxxl],
    ['the content cap', 720, 900, false, 720, spacing.xxxl, spacing.xxxl],
    ['a wide window', 1024, 768, false, 720, spacing.xxxl, spacing.xxxl],
  ])(
    'lays out %s',
    async (_name, width, height, isCompact, contentMaxWidth, horizontalGutter, sectionGap) => {
      mockWindow.width = width;
      mockWindow.height = height;
      const hook = await renderHook(() => useResponsiveLayout());

      expect(hook.result.current).toEqual({
        width,
        height,
        isCompact,
        isRegular: !isCompact,
        contentMaxWidth,
        horizontalGutter,
        sectionGap,
      });
    },
  );

  it('reads the latest window size on the next render', async () => {
    const hook = await renderHook(() => useResponsiveLayout());

    mockWindow.width = 1024;
    mockWindow.height = 500;
    await hook.rerender(undefined);

    expect(hook.result.current).toMatchObject({
      width: 1024,
      height: 500,
      isCompact: false,
      contentMaxWidth: 720,
    });
  });
});
