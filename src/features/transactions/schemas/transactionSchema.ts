import { z } from 'zod';

const paymentMethodSchema = z.enum(['cash', 'card', 'bank_transfer', 'ewallet', 'other']);

export const transactionFormSchema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(80, 'Title is too long'),
  amount: z
    .string()
    .trim()
    .min(1, 'Enter an amount')
    .refine((value) => !Number.isNaN(Number(value)), 'Enter a valid amount')
    .refine((value) => Number(value) > 0, 'Amount must be greater than 0'),
  type: z.enum(['income', 'expense']),
  category_id: z.string().min(1, 'Select a category'),
  transaction_date: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use date format YYYY-MM-DD'),
  payment_method: paymentMethodSchema,
  description: z.string().trim().max(500, 'Description is too long').optional().or(z.literal('')),
});

export type TransactionFormValues = z.infer<typeof transactionFormSchema>;

export function toCreateTransactionInput(values: TransactionFormValues) {
  return {
    title: values.title.trim(),
    amount: Number(values.amount),
    type: values.type,
    category_id: values.category_id,
    description: values.description?.trim() ? values.description.trim() : null,
    transaction_date: values.transaction_date,
    payment_method: values.payment_method,
  };
}
