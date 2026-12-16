import { createAppQueryClient } from '@/config/queryClient';

describe('query cache', () => {
  it('reuses fresh data and does not retry mutations', () => {
    const client = createAppQueryClient();
    const queries = client.getDefaultOptions().queries;
    const mutations = client.getDefaultOptions().mutations;

    expect(queries?.staleTime).toBe(60_000);
    expect(queries?.refetchOnWindowFocus).toBe(false);
    expect(mutations?.retry).toBe(0);
  });
});
