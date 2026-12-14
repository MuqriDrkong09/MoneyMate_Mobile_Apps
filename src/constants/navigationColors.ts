import { palette } from '@/theme/colors';

export const navigationColors = {
  light: {
    text: palette.textPrimaryLight,
    background: palette.backgroundLight,
    tint: palette.navy,
    tabIconDefault: '#94A3B8',
    tabIconSelected: palette.navy,
  },
  dark: {
    text: palette.textPrimaryDark,
    background: palette.backgroundDark,
    tint: '#8BB4E0',
    tabIconDefault: '#64748B',
    tabIconSelected: '#8BB4E0',
  },
} as const;
