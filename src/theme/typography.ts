import { Platform } from 'react-native';
import { configureFonts } from 'react-native-paper';

const systemFontFamily = Platform.select({
  web: 'Roboto, "Helvetica Neue", Helvetica, Arial, sans-serif',
  ios: 'System',
  default: 'sans-serif',
}) as string;

/**
 * MD3 typography tuned for a financial app (stronger headlines, clear amounts).
 */
export const appFonts = configureFonts({
  config: {
    displaySmall: {
      fontFamily: systemFontFamily,
      fontSize: 34,
      fontWeight: '700',
      letterSpacing: 0,
      lineHeight: 40,
    },
    headlineLarge: {
      fontFamily: systemFontFamily,
      fontSize: 30,
      fontWeight: '700',
      letterSpacing: 0,
      lineHeight: 38,
    },
    headlineMedium: {
      fontFamily: systemFontFamily,
      fontSize: 26,
      fontWeight: '700',
      letterSpacing: 0,
      lineHeight: 34,
    },
    headlineSmall: {
      fontFamily: systemFontFamily,
      fontSize: 22,
      fontWeight: '600',
      letterSpacing: 0,
      lineHeight: 28,
    },
    titleLarge: {
      fontFamily: systemFontFamily,
      fontSize: 20,
      fontWeight: '600',
      letterSpacing: 0,
      lineHeight: 26,
    },
    titleMedium: {
      fontFamily: systemFontFamily,
      fontSize: 16,
      fontWeight: '600',
      letterSpacing: 0.1,
      lineHeight: 24,
    },
    labelLarge: {
      fontFamily: systemFontFamily,
      fontSize: 14,
      fontWeight: '600',
      letterSpacing: 0.1,
      lineHeight: 20,
    },
  },
});
