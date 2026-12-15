/** Distinct palette for expense category pie slices (MYR analytics). */
export const ANALYTICS_CATEGORY_COLORS = [
  '#0D9488',
  '#0B1F3A',
  '#D97706',
  '#DC2626',
  '#2563EB',
  '#7C3AED',
  '#DB2777',
  '#059669',
  '#CA8A04',
  '#475569',
] as const;

export function colorForCategoryIndex(index: number): string {
  return ANALYTICS_CATEGORY_COLORS[index % ANALYTICS_CATEGORY_COLORS.length];
}
