declare const __dirname: string;

interface FsDirent {
  name: string;
  isDirectory: () => boolean;
}

interface FsModule {
  readdirSync(directory: string, options: { withFileTypes: true }): FsDirent[];
  readdirSync(directory: string): string[];
  readFileSync: (file: string, encoding: 'utf8') => string;
}

interface PathModule {
  resolve: (...parts: string[]) => string;
  join: (...parts: string[]) => string;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs') as FsModule;
// eslint-disable-next-line @typescript-eslint/no-require-imports
const path = require('path') as PathModule;

const root = path.resolve(__dirname, '../../..');

function readTree(directory: string): string[] {
  const entries = fs.readdirSync(directory, { withFileTypes: true });
  return entries.flatMap((entry: FsDirent) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '__tests__') {
        return [];
      }
      return readTree(fullPath);
    }
    return /\.(ts|tsx|js|jsx)$/.test(entry.name) ? [fullPath] : [];
  });
}

describe('security contract', () => {
  const sql = fs
    .readdirSync(path.join(root, 'supabase', 'migrations'))
    .filter((name: string) => name.endsWith('.sql'))
    .map((name: string) => fs.readFileSync(path.join(root, 'supabase', 'migrations', name), 'utf8'))
    .join('\n');

  it('enables row level security and owner checks on finance tables', () => {
    for (const table of [
      'profiles',
      'accounts',
      'categories',
      'transactions',
      'budgets',
      'recurring_transactions',
      'notification_preferences',
      'push_tokens',
      'notification_outbox',
    ]) {
      expect(sql).toContain(`alter table public.${table} enable row level security`);
    }

    expect(sql).toContain('auth.uid() = user_id');
    expect(sql).toContain('auth.uid() = id');
    expect(sql).not.toMatch(/on public\.notification_outbox for insert/i);
  });

  it('keeps the service-role key out of the mobile source', () => {
    const files = [...readTree(path.join(root, 'src')), ...readTree(path.join(root, 'app'))];
    const offenders = files.filter((file) => {
      const source = fs.readFileSync(file, 'utf8');
      return /service_role|SUPABASE_SERVICE_ROLE|sb_secret_/i.test(source);
    });

    expect(offenders).toEqual([]);
  });

  it('stores the auth session through the secure storage adapter', () => {
    const client = fs.readFileSync(
      path.join(root, 'src', 'services', 'supabase', 'client.ts'),
      'utf8',
    );
    expect(client).toContain('storage: authStorage');
    expect(client).toContain('persistSession: true');
    expect(client).toContain('supabaseAnonKey');
    expect(client).not.toMatch(/service_role/i);
  });
});
