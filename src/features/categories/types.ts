import type { MaterialIconName } from '@/theme';
import type { CategoryType } from '@/types/database';

export interface FinanceCategory {
  id: string;
  user_id: string;
  name: string;
  type: CategoryType;
  icon: MaterialIconName;
  color: string | null;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}
