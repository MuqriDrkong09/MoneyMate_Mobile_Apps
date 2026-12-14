import { resetPasswordSchema } from '@/features/auth/schemas/resetPasswordSchema';

describe('resetPasswordSchema', () => {
  it('accepts matching passwords', () => {
    const result = resetPasswordSchema.safeParse({
      password: 'securePass',
      confirmPassword: 'securePass',
    });
    expect(result.success).toBe(true);
  });

  it('rejects mismatched passwords', () => {
    const result = resetPasswordSchema.safeParse({
      password: 'securePass',
      confirmPassword: 'different1',
    });
    expect(result.success).toBe(false);
  });

  it('rejects short passwords', () => {
    const result = resetPasswordSchema.safeParse({
      password: 'short',
      confirmPassword: 'short',
    });
    expect(result.success).toBe(false);
  });
});
