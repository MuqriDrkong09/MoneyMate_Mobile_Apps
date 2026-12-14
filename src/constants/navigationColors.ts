import { palette } from '@/theme/colors';

/** Derived from brand palette for Expo Router tab/header chrome. */
export const navigationColors = {
  light: {
    text: palette.textPrimaryLight,
    background: palette.surfaceLight,
    tint: palette.navy,
    tabIconDefault: palette.textSecondaryLight,
    tabIconSelected: palette.navy,
    border: palette.outlineVariantLight,
  },
  dark: {
    text: palette.textPrimaryDark,
    background: palette.surfaceDark,
    tint: '#8BB4E0',
    tabIconDefault: palette.textSecondaryDark,
    tabIconSelected: '#8BB4E0',
    border: palette.outlineVariantDark,
  },
} as const;
