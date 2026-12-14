import { credentialsSchema } from '@/features/auth/schemas/credentialsSchema';

describe('credentialsSchema', () => {
  it('accepts valid credentials', () => {
    const result = credentialsSchema.safeParse({
      email: 'user@example.com',
      password: 'securePass',
    });

    expect(result.success).toBe(true);
  });

  it('rejects invalid email', () => {
    const result = credentialsSchema.safeParse({
      email: 'not-an-email',
      password: 'securePass',
    });

    expect(result.success).toBe(false);
  });

  it('rejects short passwords', () => {
    const result = credentialsSchema.safeParse({
      email: 'user@example.com',
      password: 'short',
    });

    expect(result.success).toBe(false);
  });
});
