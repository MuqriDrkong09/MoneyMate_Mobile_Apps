import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// Runs with the service-role key, so it must never be callable by app users.
// The public anon key is shipped in every client build, which means a valid
// Supabase JWT is not proof that the caller is trusted. Require a shared
// secret that only the scheduler (cron / pg_net / CI) knows:
//
//   supabase secrets set DISPATCH_SECRET=<long random value>
//   curl -X POST <project>/functions/v1/dispatch-notifications \
//     -H "x-dispatch-secret: <same value>" -H "Authorization: Bearer <anon key>"
const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
);

function isAuthorized(request: Request): boolean {
  const expected = Deno.env.get('DISPATCH_SECRET') ?? '';
  const provided = request.headers.get('x-dispatch-secret') ?? '';

  // Fail closed when the secret has not been configured.
  if (expected.length < 16 || provided.length !== expected.length) {
    return false;
  }

  let mismatch = 0;
  for (let index = 0; index < expected.length; index += 1) {
    mismatch |= expected.charCodeAt(index) ^ provided.charCodeAt(index);
  }
  return mismatch === 0;
}

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }
  if (!isAuthorized(request)) {
    return new Response('Unauthorized', { status: 401 });
  }

  const { data: pending, error } = await supabase
    .from('notification_outbox')
    .select('id, user_id, title, body')
    .is('sent_at', null)
    .limit(100);

  if (error) {
    return new Response(error.message, { status: 500 });
  }
  if (!pending?.length) {
    return Response.json({ sent: 0 });
  }

  const userIds = [...new Set(pending.map((row) => row.user_id))];
  const { data: tokens } = await supabase
    .from('push_tokens')
    .select('user_id, token')
    .in('user_id', userIds);

  const tokenByUser = new Map<string, string[]>();
  for (const row of tokens ?? []) {
    const current = tokenByUser.get(row.user_id) ?? [];
    current.push(row.token);
    tokenByUser.set(row.user_id, current);
  }

  const messages = pending.flatMap((row) =>
    (tokenByUser.get(row.user_id) ?? []).map((to) => ({
      to,
      title: row.title,
      body: row.body,
      sound: 'default',
    })),
  );

  if (messages.length > 0) {
    const response = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(messages),
    });

    // Keep rows pending so the next run can retry when the push service is down.
    if (!response.ok) {
      return new Response('Push service rejected the request', { status: 502 });
    }
  }

  await supabase
    .from('notification_outbox')
    .update({ sent_at: new Date().toISOString() })
    .in(
      'id',
      pending.map((row) => row.id),
    )
    .is('sent_at', null);

  return Response.json({ sent: messages.length });
});
