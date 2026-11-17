// Idempotent: insert the geocoded Bible atlas places into life_places (id = atlas_<key>). Never overwrites user places.
const { connect } = require('./_db');
const places = require('./data/lifesium-atlas-places.json');
const TYPE = { cafe: 'coffee', temple: 'temple', pier: 'pier', nature: 'nature', park: 'park', landmark: 'landmark', watersport: 'watersport', adventure: 'adventure', island: 'island' };
(async () => {
  const db = await connect();
  try {
    const regions = (await db.query('SELECT key, lat, lng FROM life_regions')).rows;
    let n = 0;
    for (const [key, p] of Object.entries(places)) {
      if (p.lat == null) continue;
      const region = regions.slice().sort((a, b) => Math.hypot(a.lat - p.lat, a.lng - p.lng) - Math.hypot(b.lat - p.lat, b.lng - p.lng))[0];
      const r = await db.query(
        `INSERT INTO life_places (id, name, map_type, lat, lng, region_key, source, pin_type, zone_key, rarity, collection_key)
         VALUES ($1,$2,$3,$4,$5,$6,'seed',$7,$8,$9,$10)
         ON CONFLICT (id) DO UPDATE SET pin_type = EXCLUDED.pin_type, zone_key = EXCLUDED.zone_key, rarity = EXCLUDED.rarity, collection_key = EXCLUDED.collection_key`,
        ['atlas_' + key, p.name, TYPE[p.category] || p.category, p.lat, p.lng, region?.key || null, p.pin, p.zone, p.rarity, p.collection]
      );
      n += r.rowCount;
    }
    console.log(JSON.stringify({ atlas_places_upserted: n }));
  } finally { await db.end?.(); }
})().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
