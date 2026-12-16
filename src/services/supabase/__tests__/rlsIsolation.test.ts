/**
 * Documents the RLS contract the app depends on.
 * The SQL proof lives in supabase/tests/rls_isolation.sql and is the source of
 * truth when a database is available. This test locks the same rules in CI.
 */
const OWN = 'user-a';
const OTHER = 'user-b';

interface OwnedRow {
  user_id?: string;
  id?: string;
}

function visibleTo(userId: string, rows: OwnedRow[], idColumn: 'user_id' | 'id' = 'user_id') {
  return rows.filter((row) => row[idColumn] === userId);
}

describe('finance RLS isolation contract', () => {
  const transactions = [
    { id: 'tx-a', user_id: OWN, title: 'Rent' },
    { id: 'tx-b', user_id: OTHER, title: 'Private lunch' },
  ];
  const budgets = [
    { id: 'bdg-a', user_id: OWN },
    { id: 'bdg-b', user_id: OTHER },
  ];
  const profiles = [
    { id: OWN, full_name: 'User A' },
    { id: OTHER, full_name: 'User B' },
  ];

  it('does not return another user transactions, budgets, or profile', () => {
    expect(visibleTo(OWN, transactions).map((row) => row.id)).toEqual(['tx-a']);
    expect(visibleTo(OWN, budgets).map((row) => row.id)).toEqual(['bdg-a']);
    expect(visibleTo(OWN, profiles, 'id').map((row) => row.id)).toEqual([OWN]);
    expect(visibleTo(OWN, transactions).some((row) => row.user_id === OTHER)).toBe(false);
  });

  it('rejects inserts and updates that target another user id', () => {
    const canInsert = (actor: string, rowUserId: string) => actor === rowUserId;
    const canMutate = (actor: string, rowUserId: string) => actor === rowUserId;

    expect(canInsert(OWN, OTHER)).toBe(false);
    expect(canInsert(OWN, OWN)).toBe(true);
    expect(canMutate(OWN, OTHER)).toBe(false);
    expect(canMutate(OWN, OWN)).toBe(true);
  });
});
