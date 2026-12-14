import { MD3DarkTheme, MD3LightTheme, type MD3Theme } from 'react-native-paper';

import { palette } from '@/src/theme/colors';

export const lightTheme: MD3Theme = {
  ...MD3LightTheme,
  roundness: 12,
  colors: {
    ...MD3LightTheme.colors,
    primary: palette.navy,
    onPrimary: '#FFFFFF',
    primaryContainer: '#D6E4F5',
    onPrimaryContainer: palette.navyDark,
    secondary: palette.teal,
    onSecondary: '#FFFFFF',
    secondaryContainer: '#CCFBF1',
    onSecondaryContainer: '#134E4A',
    tertiary: palette.tealLight,
    background: palette.backgroundLight,
    onBackground: palette.textPrimaryLight,
    surface: palette.surfaceLight,
    onSurface: palette.textPrimaryLight,
    surfaceVariant: '#E8EEF5',
    onSurfaceVariant: palette.textSecondaryLight,
    error: palette.error,
    onError: '#FFFFFF',
    outline: '#CBD5E1',
  },
};

export const darkTheme: MD3Theme = {
  ...MD3DarkTheme,
  roundness: 12,
  colors: {
    ...MD3DarkTheme.colors,
    primary: '#8BB4E0',
    onPrimary: palette.navyDark,
    primaryContainer: palette.navyLight,
    onPrimaryContainer: '#D6E4F5',
    secondary: palette.tealLight,
    onSecondary: '#042F2E',
    secondaryContainer: '#0F766E',
    onSecondaryContainer: '#CCFBF1',
    tertiary: palette.teal,
    background: palette.backgroundDark,
    onBackground: palette.textPrimaryDark,
    surface: palette.surfaceDark,
    onSurface: palette.textPrimaryDark,
    surfaceVariant: '#1E2F45',
    onSurfaceVariant: palette.textSecondaryDark,
    error: '#F87171',
    onError: '#450A0A',
    outline: '#334155',
  },
};
