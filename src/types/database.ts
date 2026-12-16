export type AccountType = 'cash' | 'bank' | 'ewallet' | 'credit' | 'other';
export type TransactionType = 'income' | 'expense' | 'transfer';
export type CategoryType = 'income' | 'expense';
export type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'ewallet' | 'other';
export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface Profile {
  id: string;
  full_name: string | null;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface Account {
  id: string;
  user_id: string;
  name: string;
  type: AccountType;
  balance: number;
  currency: string;
  is_archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  type: CategoryType;
  icon: string | null;
  color: string | null;
  is_system: boolean;
  created_at: string;
  updated_at: string;
}

export interface Transaction {
  id: string;
  user_id: string;
  account_id: string;
  category_id: string | null;
  type: TransactionType;
  amount: number;
  title: string | null;
  description: string | null;
  note: string | null;
  payment_method: PaymentMethod | null;
  occurred_at: string;
  created_at: string;
  updated_at: string;
}

export interface Budget {
  id: string;
  user_id: string;
  category_id: string;
  amount: number;
  month: string;
  created_at: string;
  updated_at: string;
}

export interface RecurringTransaction {
  id: string;
  user_id: string;
  account_id: string;
  category_id: string | null;
  type: TransactionType;
  amount: number;
  note: string | null;
  frequency: RecurringFrequency;
  next_run_at: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: Profile;
        Insert: {
          id: string;
          full_name?: string | null;
          currency?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<Profile, 'id'>>;
      };
      accounts: {
        Row: Account;
        Insert: Omit<Account, 'id' | 'created_at' | 'updated_at' | 'balance' | 'is_archived'> & {
          id?: string;
          balance?: number;
          is_archived?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<Account, 'id' | 'user_id'>>;
      };
      categories: {
        Row: Category;
        Insert: Omit<Category, 'id' | 'created_at' | 'updated_at' | 'is_system'> & {
          id?: string;
          is_system?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<Category, 'id' | 'user_id'>>;
      };
      transactions: {
        Row: Transaction;
        Insert: Omit<
          Transaction,
          'id' | 'created_at' | 'updated_at' | 'title' | 'description' | 'payment_method'
        > & {
          id?: string;
          title?: string | null;
          description?: string | null;
          payment_method?: PaymentMethod | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<Transaction, 'id' | 'user_id'>>;
      };
      budgets: {
        Row: Budget;
        Insert: Omit<Budget, 'id' | 'created_at' | 'updated_at'> & {
          id?: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<Budget, 'id' | 'user_id'>>;
      };
      recurring_transactions: {
        Row: RecurringTransaction;
        Insert: Omit<RecurringTransaction, 'id' | 'created_at' | 'updated_at' | 'is_active'> & {
          id?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Omit<RecurringTransaction, 'id' | 'user_id'>>;
      };
    };
  };
}
