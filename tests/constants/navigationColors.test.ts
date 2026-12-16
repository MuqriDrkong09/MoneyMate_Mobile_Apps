import { navigationColors } from '@/constants/navigationColors';
import { palette } from '@/theme/colors';

const KEYS = ['text', 'background', 'tint', 'tabIconDefault', 'tabIconSelected', 'border'] as const;
const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

describe('navigationColors', () => {
  it('defines a light and a dark scheme', () => {
    expect(Object.keys(navigationColors).sort()).toEqual(['dark', 'light']);
  });

  it.each(['light', 'dark'] as const)(
    '%s scheme defines every key the tab layout reads',
    (scheme) => {
      expect(Object.keys(navigationColors[scheme]).sort()).toEqual([...KEYS].sort());
    },
  );

  it.each(['light', 'dark'] as const)('%s scheme only uses hex colors', (scheme) => {
    for (const key of KEYS) {
      expect(navigationColors[scheme][key]).toMatch(HEX_COLOR);
    }
  });

  it('derives the light scheme from the brand palette', () => {
    expect(navigationColors.light).toEqual({
      text: palette.textPrimaryLight,
      background: palette.surfaceLight,
      tint: palette.navy,
      tabIconDefault: palette.textSecondaryLight,
      tabIconSelected: palette.navy,
      border: palette.outlineVariantLight,
    });
  });

  it('derives the dark scheme from the brand palette with a lighter tint', () => {
    expect(navigationColors.dark).toEqual({
      text: palette.textPrimaryDark,
      background: palette.surfaceDark,
      tint: '#8BB4E0',
      tabIconDefault: palette.textSecondaryDark,
      tabIconSelected: '#8BB4E0',
      border: palette.outlineVariantDark,
    });
  });

  it('highlights the selected tab with the same color as the tint in both schemes', () => {
    expect(navigationColors.light.tabIconSelected).toBe(navigationColors.light.tint);
    expect(navigationColors.dark.tabIconSelected).toBe(navigationColors.dark.tint);
  });

  it('keeps the selected and default tab icons visually distinct', () => {
    for (const scheme of ['light', 'dark'] as const) {
      expect(navigationColors[scheme].tabIconSelected).not.toBe(
        navigationColors[scheme].tabIconDefault,
      );
    }
  });

  it('uses different backgrounds and text colors for light and dark', () => {
    expect(navigationColors.light.background).not.toBe(navigationColors.dark.background);
    expect(navigationColors.light.text).not.toBe(navigationColors.dark.text);
  });

  it('keeps text readable against its background in both schemes', () => {
    function luminance(hex: string) {
      const channels = [1, 3, 5].map((start) => {
        const value = parseInt(hex.slice(start, start + 2), 16) / 255;
        return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    }

    function contrast(a: string, b: string) {
      const [lighter, darker] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (lighter + 0.05) / (darker + 0.05);
    }

    for (const scheme of ['light', 'dark'] as const) {
      const { text, background } = navigationColors[scheme];
      // WCAG AA for normal text.
      expect(contrast(text, background)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
