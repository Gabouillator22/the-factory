const { connect } = require('./_db');

async function main() {
  const db = await connect();
  try {
    await db.query(`CREATE OR REPLACE FUNCTION factory_refresh_hook_uses() RETURNS trigger LANGUAGE plpgsql AS $fn$
      BEGIN
        UPDATE hooks h SET uses_count=(SELECT count(*) FROM piece_hooks ph WHERE ph.hook_id=h.id)
        WHERE h.id=COALESCE(NEW.hook_id, OLD.hook_id); RETURN COALESCE(NEW, OLD);
      END; $fn$`);
    await db.query(`DROP TRIGGER IF EXISTS piece_hooks_refresh_hook_uses ON piece_hooks`);
    await db.query(`CREATE TRIGGER piece_hooks_refresh_hook_uses AFTER INSERT OR DELETE ON piece_hooks FOR EACH ROW EXECUTE FUNCTION factory_refresh_hook_uses()`);
    await db.query(`CREATE OR REPLACE FUNCTION factory_set_piece_published_at() RETURNS trigger LANGUAGE plpgsql AS $fn$
      BEGIN IF NEW.status::text='posted' AND OLD.status::text IS DISTINCT FROM 'posted' AND NEW.published_at IS NULL THEN NEW.published_at=now(); END IF; RETURN NEW; END; $fn$`);
    await db.query(`DROP TRIGGER IF EXISTS pieces_set_published_at ON pieces`);
    await db.query(`CREATE TRIGGER pieces_set_published_at BEFORE UPDATE OF status ON pieces FOR EACH ROW EXECUTE FUNCTION factory_set_piece_published_at()`);
    console.log('connectivity triggers ready');
  } finally { await db.end(); }
}
main().catch((error) => { console.error(error); process.exit(1); });
