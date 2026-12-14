export interface DemoBudget {
  id: string;
  name: string;
  spent: number;
  limit: number;
  icon: 'food' | 'car' | 'home-city-outline' | 'shopping-outline' | 'gamepad-variant-outline';
}

export const demoBudgets: DemoBudget[] = [
  { id: '1', name: 'Groceries', spent: 420, limit: 600, icon: 'food' },
  { id: '2', name: 'Transport', spent: 180, limit: 250, icon: 'car' },
  { id: '3', name: 'Housing', spent: 1450, limit: 1600, icon: 'home-city-outline' },
  { id: '4', name: 'Shopping', spent: 95, limit: 300, icon: 'shopping-outline' },
  { id: '5', name: 'Entertainment', spent: 210, limit: 200, icon: 'gamepad-variant-outline' },
];
