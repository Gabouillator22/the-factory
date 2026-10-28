// Idempotent DM automation tables. No existing rows are removed or rewritten.
const { connect } = require('./_db');

const statements = [
  `CREATE TABLE IF NOT EXISTS public.contacts (
    id text PRIMARY KEY, channel text NOT NULL, external_id text NOT NULL, username text, name text, avatar_url text,
    is_follower boolean, follower_checked_at timestamptz, email text, phone text, tags text[] NOT NULL DEFAULT '{}',
    custom_fields jsonb NOT NULL DEFAULT '{}'::jsonb, points integer NOT NULL DEFAULT 0, referral_code text UNIQUE,
    referred_by_id text, last_inbound_at timestamptz, human_takeover boolean NOT NULL DEFAULT false,
    opted_out boolean NOT NULL DEFAULT false, trust_score integer NOT NULL DEFAULT 100,
    source_automation_id text, source_piece_id text, created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(channel, external_id)
  )`,
  `CREATE TABLE IF NOT EXISTS public.automations (
    id text PRIMARY KEY, name text NOT NULL, channel text NOT NULL DEFAULT 'instagram', status text NOT NULL DEFAULT 'draft',
    trigger_type text NOT NULL, trigger_config jsonb NOT NULL DEFAULT '{}'::jsonb, flow jsonb NOT NULL DEFAULT '{"nodes":[],"edges":[]}'::jsonb,
    cta_id text, piece_id text, follower_gate boolean NOT NULL DEFAULT false,
    triggered integer NOT NULL DEFAULT 0, delivered integer NOT NULL DEFAULT 0, converted integer NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.conversation_states (
    id text PRIMARY KEY, contact_id text NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
    automation_id text NOT NULL REFERENCES public.automations(id) ON DELETE CASCADE, current_node_id text,
    vars jsonb NOT NULL DEFAULT '{}'::jsonb, status text NOT NULL DEFAULT 'waiting_input', resume_at timestamptz,
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.dm_messages (
    id text PRIMARY KEY, contact_id text NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
    direction text NOT NULL, channel text NOT NULL, text text, payload jsonb NOT NULL DEFAULT '{}'::jsonb,
    external_message_id text UNIQUE, automation_id text, ai_generated boolean NOT NULL DEFAULT false,
    status text NOT NULL DEFAULT 'queued', error text, created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.webhook_events (
    id text PRIMARY KEY, source text NOT NULL, external_id text NOT NULL, payload jsonb NOT NULL,
    status text NOT NULL DEFAULT 'received', error text, received_at timestamptz NOT NULL DEFAULT now(), processed_at timestamptz,
    UNIQUE(source, external_id)
  )`,
  `CREATE TABLE IF NOT EXISTS public.outbound_queue (
    id text PRIMARY KEY, contact_id text NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
    channel text NOT NULL, payload jsonb NOT NULL, not_before timestamptz NOT NULL DEFAULT now(),
    attempts integer NOT NULL DEFAULT 0, status text NOT NULL DEFAULT 'pending', last_error text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.knowledge_docs (
    id text PRIMARY KEY, title text NOT NULL, content text NOT NULL, source_url text, resource_id text,
    active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.contests (
    id text PRIMARY KEY, name text NOT NULL, rules jsonb NOT NULL DEFAULT '{}'::jsonb, start_at timestamptz,
    end_at timestamptz, prize text, public_slug text UNIQUE, active boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.points_events (
    id text PRIMARY KEY, contact_id text NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
    contest_id text NOT NULL REFERENCES public.contests(id) ON DELETE CASCADE, kind text NOT NULL,
    points integer NOT NULL, ref text NOT NULL DEFAULT '', created_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE(contact_id, contest_id, kind, ref)
  )`,
  `CREATE TABLE IF NOT EXISTS public.broadcasts (
    id text PRIMARY KEY, name text NOT NULL, audience jsonb NOT NULL DEFAULT '{}'::jsonb,
    message jsonb NOT NULL DEFAULT '{}'::jsonb, scheduled_at timestamptz, status text NOT NULL DEFAULT 'draft',
    eligible_count integer NOT NULL DEFAULT 0, sent_count integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.quizzes (
    id text PRIMARY KEY, automation_id text NOT NULL REFERENCES public.automations(id) ON DELETE CASCADE,
    questions jsonb NOT NULL DEFAULT '[]'::jsonb, scoring jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.courses (
    id text PRIMARY KEY, name text NOT NULL, lessons jsonb NOT NULL DEFAULT '[]'::jsonb,
    active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.course_enrollments (
    id text PRIMARY KEY, contact_id text NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
    course_id text NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE, progress jsonb NOT NULL DEFAULT '{}'::jsonb,
    next_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(contact_id, course_id)
  )`,
  `CREATE TABLE IF NOT EXISTS public.affiliates (
    id text PRIMARY KEY, contact_id text NOT NULL UNIQUE REFERENCES public.contacts(id) ON DELETE CASCADE,
    code text NOT NULL UNIQUE, commission_rule jsonb NOT NULL DEFAULT '{}'::jsonb,
    balance numeric(12,2) NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.affiliate_conversions (
    id text PRIMARY KEY, affiliate_id text NOT NULL REFERENCES public.affiliates(id) ON DELETE CASCADE,
    payment_id text, amount numeric(12,2) NOT NULL, status text NOT NULL DEFAULT 'pending', created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.payouts (
    id text PRIMARY KEY, affiliate_id text NOT NULL REFERENCES public.affiliates(id) ON DELETE CASCADE,
    amount numeric(12,2) NOT NULL, status text NOT NULL DEFAULT 'pending', created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.flow_imports (
    id text PRIMARY KEY, source text NOT NULL, raw jsonb NOT NULL DEFAULT '{}'::jsonb,
    report jsonb NOT NULL DEFAULT '{}'::jsonb, automation_id text REFERENCES public.automations(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.outbound_webhooks (
    id text PRIMARY KEY, name text NOT NULL, url text NOT NULL, secret text,
    events text[] NOT NULL DEFAULT '{}', active boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.payment_links (
    id text PRIMARY KEY, name text NOT NULL, stripe_price_id text, url text NOT NULL,
    active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.payments (
    id text PRIMARY KEY, contact_id text NOT NULL REFERENCES public.contacts(id) ON DELETE CASCADE,
    stripe_session_id text UNIQUE, amount numeric(12,2) NOT NULL DEFAULT 0, currency text NOT NULL DEFAULT 'usd',
    status text NOT NULL DEFAULT 'pending', created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS public.email_campaigns (
    id text PRIMARY KEY, subject text NOT NULL, body text NOT NULL, audience jsonb NOT NULL DEFAULT '{}'::jsonb,
    status text NOT NULL DEFAULT 'draft', sent_count integer NOT NULL DEFAULT 0, created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS contacts_created_idx ON public.contacts(created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS contacts_last_inbound_idx ON public.contacts(last_inbound_at DESC)`,
  `CREATE INDEX IF NOT EXISTS automations_status_channel_idx ON public.automations(status, channel)`,
  `CREATE INDEX IF NOT EXISTS conversation_states_contact_status_idx ON public.conversation_states(contact_id, status)`,
  `CREATE INDEX IF NOT EXISTS dm_messages_contact_created_idx ON public.dm_messages(contact_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS webhook_events_status_received_idx ON public.webhook_events(status, received_at)`,
  `CREATE INDEX IF NOT EXISTS outbound_queue_status_not_before_idx ON public.outbound_queue(status, not_before)`,
  `CREATE INDEX IF NOT EXISTS points_events_contact_created_idx ON public.points_events(contact_id, created_at DESC)`,
  `CREATE INDEX IF NOT EXISTS broadcasts_status_scheduled_idx ON public.broadcasts(status, scheduled_at)`,
  `CREATE INDEX IF NOT EXISTS payments_contact_created_idx ON public.payments(contact_id, created_at DESC)`
];

(async () => {
  const db = await connect();
  try {
    for (const statement of statements) await db.query(statement);
    console.log('DM automation tables and indexes ready');
  } finally {
    await db.end();
  }
})().catch((error) => { console.error(error); process.exit(1); });
