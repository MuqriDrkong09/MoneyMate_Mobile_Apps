import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
);

Deno.serve(async () => {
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
    await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(messages),
    });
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
