import type { ComponentProps } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';

export type MaterialIconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const iconSizes = {
  sm: 16,
  md: 20,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const navIcons = {
  home: 'home-outline',
  homeActive: 'home',
  transactions: 'swap-horizontal',
  budgets: 'wallet-outline',
  budgetsActive: 'wallet',
  analytics: 'chart-box-outline',
  analyticsActive: 'chart-box',
  profile: 'account-outline',
  profileActive: 'account',
} as const satisfies Record<string, MaterialIconName>;

export const uiIcons = {
  income: 'arrow-down-left',
  expense: 'arrow-up-right',
  search: 'magnify',
  empty: 'inbox-outline',
  chart: 'chart-areaspline',
  info: 'information-outline',
  settings: 'cog-outline',
  signOut: 'logout',
  add: 'plus',
  calendar: 'calendar',
  chevronRight: 'chevron-right',
} as const satisfies Record<string, MaterialIconName>;
