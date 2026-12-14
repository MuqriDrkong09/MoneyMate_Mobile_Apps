import { signUpSchema } from '@/src/features/auth/schemas/signUpSchema';

describe('signUpSchema', () => {
  it('accepts matching passwords', () => {
    const result = signUpSchema.safeParse({
      fullName: 'Ahmad Ali',
      email: 'ahmad@example.com',
      password: 'securePass',
      confirmPassword: 'securePass',
    });

    expect(result.success).toBe(true);
  });

  it('rejects mismatched passwords', () => {
    const result = signUpSchema.safeParse({
      fullName: 'Ahmad Ali',
      email: 'ahmad@example.com',
      password: 'securePass',
      confirmPassword: 'different',
    });

    expect(result.success).toBe(false);
  });
});
