import { useWindowDimensions } from 'react-native';

import { spacing } from '@/theme';

const COMPACT_MAX_WIDTH = 600;

export function useResponsiveLayout() {
  const { width, height } = useWindowDimensions();
  const isCompact = width < COMPACT_MAX_WIDTH;
  const contentMaxWidth = isCompact ? width : Math.min(width, 720);
  const horizontalGutter = isCompact ? spacing.xl : spacing.xxxl;
  const sectionGap = isCompact ? spacing.xxl : spacing.xxxl;

  return {
    width,
    height,
    isCompact,
    isRegular: !isCompact,
    contentMaxWidth,
    horizontalGutter,
    sectionGap,
  };
}
