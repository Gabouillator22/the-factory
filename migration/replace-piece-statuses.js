const { connect } = require('./_db');

async function main() {
  const db = await connect();
  for (const value of ['writing', 'script_approved', 'ready_to_shoot', 'ready_to_edit', 'editing', 'ready_to_post']) {
    await db.query(`ALTER TYPE "PieceStatus" ADD VALUE IF NOT EXISTS '${value}'`);
  }
  const mapping = {
    backlog: 'writing',
    script_validated: 'script_approved',
    to_shoot: 'ready_to_shoot',
    in_edit: 'editing',
    edited: 'ready_to_post',
    in_review: 'ready_to_post',
    approved: 'ready_to_post',
    scheduled: 'ready_to_post',
    analyzed: 'idea',
    recycled: 'idea',
  };
  for (const [from, to] of Object.entries(mapping)) {
    const result = await db.query(`UPDATE pieces SET status = $1::"PieceStatus" WHERE status = $2::"PieceStatus"`, [to, from]);
    console.log(`${from} -> ${to}: ${result.rowCount}`);
  }
  await db.end();
}

main().catch((error) => { console.error(error); process.exit(1); });
