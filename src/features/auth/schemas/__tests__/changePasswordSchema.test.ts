import { changePasswordSchema } from '@/features/auth/schemas/changePasswordSchema';

describe('changePasswordSchema', () => {
  it('accepts a valid password change', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'oldPass12',
      password: 'newPass12',
      confirmPassword: 'newPass12',
    });
    expect(result.success).toBe(true);
  });

  it('rejects mismatched new passwords', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'oldPass12',
      password: 'newPass12',
      confirmPassword: 'otherPass',
    });
    expect(result.success).toBe(false);
  });

  it('rejects reusing the current password', () => {
    const result = changePasswordSchema.safeParse({
      currentPassword: 'samePass1',
      password: 'samePass1',
      confirmPassword: 'samePass1',
    });
    expect(result.success).toBe(false);
  });
});
