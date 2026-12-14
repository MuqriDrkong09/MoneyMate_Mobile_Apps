import type { TransactionType } from '@/components/cards';
import type { MaterialIconName } from '@/theme';

export interface DemoTransaction {
  id: string;
  title: string;
  category: string;
  amount: number;
  type: TransactionType;
  dateLabel: string;
  icon?: MaterialIconName;
}
