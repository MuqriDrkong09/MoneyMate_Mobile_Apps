import { z } from 'zod';

export const budgetFormSchema = z.object({
  category_id: z.string().min(1, 'Select a category'),
  budget_amount: z
    .string()
    .trim()
    .min(1, 'Enter a budget amount')
    .refine((value) => !Number.isNaN(Number(value)), 'Enter a valid amount')
    .refine((value) => Number(value) > 0, 'Budget amount must be greater than 0'),
  month: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}$/, 'Use month format YYYY-MM'),
});

export type BudgetFormValues = z.infer<typeof budgetFormSchema>;

export function toCreateBudgetInput(values: BudgetFormValues) {
  return {
    category_id: values.category_id,
    budget_amount: Number(values.budget_amount),
    month: values.month,
  };
}
