const { connect } = require('./_db');

const sql = `
CREATE TABLE IF NOT EXISTS biz_clients (
  id TEXT PRIMARY KEY, nom TEXT NOT NULL, statut TEXT NOT NULL DEFAULT 'prospect',
  mrr_cents INTEGER NOT NULL DEFAULT 0, date_debut TIMESTAMPTZ NOT NULL,
  date_fin TIMESTAMPTZ, notes TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS biz_projects (
  id TEXT PRIMARY KEY, client_id TEXT REFERENCES biz_clients(id), nom TEXT NOT NULL,
  statut TEXT NOT NULL DEFAULT 'idee', date_debut TIMESTAMPTZ NOT NULL, date_echeance TIMESTAMPTZ,
  owner TEXT NOT NULL DEFAULT 'Gabriel', created_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS biz_tasks (
  id TEXT PRIMARY KEY, project_id TEXT REFERENCES biz_projects(id), client_id TEXT REFERENCES biz_clients(id),
  titre TEXT NOT NULL, description TEXT, statut TEXT NOT NULL DEFAULT 'a_faire', priorite TEXT NOT NULL DEFAULT 'normale',
  echeance TIMESTAMPTZ, source TEXT NOT NULL DEFAULT 'manuel', created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), completed_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS biz_payments (
  id TEXT PRIMARY KEY, client_id TEXT NOT NULL REFERENCES biz_clients(id), montant_cents INTEGER NOT NULL,
  devise TEXT NOT NULL DEFAULT 'EUR', statut TEXT NOT NULL DEFAULT 'attendu', date_echeance TIMESTAMPTZ NOT NULL,
  date_paiement TIMESTAMPTZ, description TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS biz_alerts (
  id TEXT PRIMARY KEY, type TEXT NOT NULL, gravite TEXT NOT NULL, titre TEXT NOT NULL, description TEXT NOT NULL,
  lien_entite TEXT, resolu BOOLEAN NOT NULL DEFAULT false, created_at TIMESTAMPTZ NOT NULL DEFAULT now(), resolved_at TIMESTAMPTZ
);
CREATE TABLE IF NOT EXISTS biz_calendar_events (
  id TEXT PRIMARY KEY, titre TEXT NOT NULL, debut TIMESTAMPTZ NOT NULL, fin TIMESTAMPTZ,
  source TEXT NOT NULL DEFAULT 'manuel', external_id TEXT, client_id TEXT REFERENCES biz_clients(id), created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS biz_tasks_status_due_idx ON biz_tasks(statut, echeance);
CREATE INDEX IF NOT EXISTS biz_calendar_events_start_idx ON biz_calendar_events(debut);
`;

(async () => {
  const db = await connect();
  try { await db.query(sql); console.log('Business OS tables ready'); }
  finally { await db.end(); }
})().catch((error) => { console.error(error); process.exit(1); });
