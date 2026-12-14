export const palette = {
  navy: '#0B1F3A',
  navyDark: '#061427',
  navyLight: '#1A3A5C',
  teal: '#0D9488',
  tealLight: '#14B8A6',
  backgroundLight: '#F5F7FA',
  backgroundDark: '#0A1220',
  surfaceLight: '#FFFFFF',
  surfaceDark: '#132033',
  success: '#16A34A',
  warning: '#D97706',
  error: '#DC2626',
  textPrimaryLight: '#0F172A',
  textPrimaryDark: '#F8FAFC',
  textSecondaryLight: '#64748B',
  textSecondaryDark: '#94A3B8',
} as const;

export type PaletteColor = (typeof palette)[keyof typeof palette];
