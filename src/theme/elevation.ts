import { palette } from '@/theme/colors';

export const elevationLevels = {
  level0: 0,
  level1: 1,
  level2: 2,
  level3: 3,
  level4: 4,
  level5: 5,
} as const;

export type ElevationLevel = keyof typeof elevationLevels;

export const elevationSurfaces = {
  light: {
    level0: palette.surfaceLight,
    level1: palette.surfaceContainerLight,
    level2: '#E8EEF5',
    level3: palette.surfaceContainerHighLight,
    level4: palette.surfaceContainerHighestLight,
    level5: '#CED8E6',
  },
  dark: {
    level0: palette.surfaceDark,
    level1: palette.surfaceContainerDark,
    level2: '#1E2F45',
    level3: palette.surfaceContainerHighDark,
    level4: palette.surfaceContainerHighestDark,
    level5: '#314760',
  },
} as const;
