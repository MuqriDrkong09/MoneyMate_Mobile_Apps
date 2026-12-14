export const radii = {
  none: 0,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 9999,
} as const;

export type RadiusToken = keyof typeof radii;

/** Aligns with Paper MD3 `theme.roundness` (multiplied by component factors). */
export const themeRoundness = radii.md;
