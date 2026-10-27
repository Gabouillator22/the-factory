/*
 * Reconcile the canonical Airtable post names and carousel slide records.
 * Safe to run repeatedly. It only touches rows identified by airtable_rec_id.
 * Usage: node migration/reconcile-airtable-posts-and-carousel-slides.js
 */
require('dotenv').config({ path: '.env.local' });
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');

const rawRoot = '/Users/gabriellecot/.claude/projects/-Users-gabriellecot-Desktop-GAB-SECOND-BRAIN/90172367-af43-45f5-85b3-ce8005733b3e/tool-results';
const rawFile = (name) => path.join(rawRoot, name);
const clean = (value) => value == null ? null : String(value).trim() || null;
const first = (fields, names) => {
  const key = Object.keys(fields || {}).find((candidate) => names.includes(candidate.trim().toLowerCase()));
  return key ? fields[key] : null;
};
const text = (value) => {
  if (value == null) return null;
  if (typeof value === 'object') return clean(value.value || value.name || value.url || value.id);
  return clean(value);
};
const bool = (value) => value === true || value === 1 || value === '1' || String(value || '').toLowerCase() === 'true';
const enumStatus = (value) => {
  const v = String(value || '').toLowerCase();
  if (v.includes('posted') || v.includes('published')) return 'posted';
  if (v.includes('schedule')) return 'scheduled';
  if (v.includes('approved') || v.includes('ready')) return 'approved';
  if (v.includes('script')) return 'scripted';
  if (v === 'idea') return 'idea';
  if (v.includes('edit') || v.includes('production')) return 'in_edit';
  if (v.includes('archive')) return 'recycled';
  return 'backlog';
};
const funnel = (value) => {
  const v = String(value || '').toUpperCase();
  if (v.startsWith('TOF')) return 'TOFU';
  if (v.startsWith('MID') || v.startsWith('MOF')) return 'MOFU';
  if (v.startsWith('BOF') || v.startsWith('BOT')) return 'BOFU';
  return null;
};
const readRecords = (file) => JSON.parse(fs.readFileSync(file, 'utf8')).records || [];

function parseSlides(fields) {
  const source = text(first(fields, ['thread carrousel', 'thread carousel', 'slides content', 'slides']));
  if (!source) return [];
  const matches = [...source.matchAll(/(?:^|\n)\s*Slide\s+(\d+)\s*\n/gi)];
  if (!matches.length) return [];
  return matches.map((match, index) => {
    const start = match.index + match[0].length;
    const end = matches[index + 1]?.index ?? source.length;
    const block = source.slice(start, end).trim();
    const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
    return {
      position: Number(match[1]) || index + 1,
      headline: lines.shift() || '',
      body: lines.join('\n'),
      beat: null,
    };
  });
}

async function main() {
  const db = new Client({ connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL });
  await db.connect();
  await db.query('BEGIN');
  try {
    let updated = 0;
    let carousels = 0;
    let slides = 0;

    const pieceMapRows = await db.query('SELECT id, airtable_rec_id FROM pieces WHERE airtable_rec_id IS NOT NULL');
    const pieceMap = new Map(pieceMapRows.rows.map((row) => [row.airtable_rec_id, row.id]));
    const instagram = readRecords(rawFile('mcp-airtable-list_records-1792235854671.txt'));
    const pieceUpdates = [];
    const carouselRows = [];
    const slideRows = [];
    for (const record of instagram) {
      const fields = record.fields || {};
      const pieceId = pieceMap.get(record.id);
      if (!pieceId) continue;
      const post = text(fields.Post) || '(untitled post)';
      const format = String(fields.Format || '').toLowerCase().includes('carousel') ? 'carousel_designed' : 'short';
      pieceUpdates.push({ pieceId, post, hook: text(fields.Hook), fields, contentIdea: text(fields['Content Idea']), angle: text(fields['Angle '] || fields.Angle), pain: text(fields.Pain), who: text(fields.Who), why: text(fields.Why), ctaGenerator: text(fields['CTA Generator']), hookGenerator: text(fields['Hook Generator IA']), carouselArchetype: text(fields['Carrousel Archetype']), carouselSubFormat: text(fields['Carrousel Sub Format']), isPlanned: bool(fields['Is Planned']), isPosted: bool(fields['Is Posted']), isProduced: bool(fields['Is Produced']), airtableStatus: text(fields.Status), format, status: enumStatus(fields.Status), funnel: funnel(fields.Funnel) });

      if (format !== 'carousel_designed') continue;
      const carouselId = `air_carousel_${pieceId}`;
      carouselRows.push({ id: carouselId, pieceId, title: post, archetype: text(fields['Carrousel Archetype']), caption: text(fields.Notes), airtableId: record.id });

      const parsedSlides = parseSlides(fields);
      for (const slide of parsedSlides) {
        slideRows.push({ id: `air_slide_${record.id}_${slide.position}`, carouselId, position: slide.position, headline: slide.headline, body: slide.body, beat: slide.beat, status: 'idea' });
      }
    }

    if (pieceUpdates.length) {
      const result = await db.query(`
        UPDATE pieces p SET title = v.title, hook_text = COALESCE(v.hook, p.hook_text),
          airtable_fields = v.fields, airtable_hook = v.hook, content_idea = v.content_idea,
          angle = v.angle, pain = v.pain, who = v.who, why = v.why, cta_generator = v.cta_generator,
          hook_generator_ia = v.hook_generator, carousel_archetype = v.carousel_archetype,
          carousel_sub_format = v.carousel_sub_format, is_planned = v.is_planned, is_posted = v.is_posted,
          is_produced = v.is_produced, airtable_status = v.airtable_status, format = v.format::"PieceFormat",
          status = v.status::"PieceStatus", funnel = v.funnel::"Funnel", updated_at = now()
        FROM jsonb_to_recordset($1::jsonb) AS v(
          piece_id text, title text, hook text, fields jsonb, content_idea text, angle text, pain text,
          who text, why text, cta_generator text, hook_generator text, carousel_archetype text,
          carousel_sub_format text, is_planned boolean, is_posted boolean, is_produced boolean,
          airtable_status text, format text, status text, funnel text
        ) WHERE p.id = v.piece_id
      `, [JSON.stringify(pieceUpdates.map((item) => ({ piece_id: item.pieceId, title: item.post, hook: item.hook, fields: item.fields, content_idea: item.contentIdea, angle: item.angle, pain: item.pain, who: item.who, why: item.why, cta_generator: item.ctaGenerator, hook_generator: item.hookGenerator, carousel_archetype: item.carouselArchetype, carousel_sub_format: item.carouselSubFormat, is_planned: item.isPlanned, is_posted: item.isPosted, is_produced: item.isProduced, airtable_status: item.airtableStatus, format: item.format, status: item.status, funnel: item.funnel })))]);
      updated += result.rowCount;
    }
    if (carouselRows.length) {
      const result = await db.query(`
        INSERT INTO carousels (id, piece_id, title, archetype, caption, airtable_id, created_at)
        SELECT id, piece_id, title, archetype, caption, airtable_id, now()
        FROM jsonb_to_recordset($1::jsonb) AS v(id text, piece_id text, title text, archetype text, caption text, airtable_id text)
        ON CONFLICT (id) DO UPDATE SET piece_id = EXCLUDED.piece_id, title = EXCLUDED.title, archetype = EXCLUDED.archetype, caption = EXCLUDED.caption
      `, [JSON.stringify(carouselRows.map((row) => ({ id: row.id, piece_id: row.pieceId, title: row.title, archetype: row.archetype, caption: row.caption, airtable_id: row.airtableId })))]);
      carousels += result.rowCount;
    }
    if (carouselRows.length) await db.query('DELETE FROM slides WHERE carousel_id = ANY($1::text[])', [carouselRows.map((row) => row.id)]);
    if (slideRows.length) {
      const result = await db.query(`
        INSERT INTO slides (id, carousel_id, position, headline, body, beat, status)
        SELECT id, carousel_id, position, headline, body, beat, status
        FROM jsonb_to_recordset($1::jsonb) AS v(id text, carousel_id text, position integer, headline text, body text, beat text, status text)
        ON CONFLICT (id) DO UPDATE SET position = EXCLUDED.position, headline = EXCLUDED.headline, body = EXCLUDED.body, beat = EXCLUDED.beat, status = EXCLUDED.status
      `, [JSON.stringify(slideRows.map((row) => ({ id: row.id, carousel_id: row.carouselId, position: row.position, headline: row.headline, body: row.body, beat: row.beat, status: row.status })))]);
      slides += result.rowCount;
    }

    const youtubePath = path.join(__dirname, 'raw', 'youtube.json');
    if (fs.existsSync(youtubePath)) {
      const youtubeUpdates = [];
      for (const record of JSON.parse(fs.readFileSync(youtubePath, 'utf8'))) {
        const post = text(record.assetName);
        if (!post) continue;
        youtubeUpdates.push({ airtableId: record.id, title: post, hook: text(record.hook), video: text(record.mediaUrl), thumbnail: text(record.thumbnailUrl), url: text(record.publishedUrl || record.originalLink), status: text(record.status) });
      }
      if (youtubeUpdates.length) {
        const result = await db.query(`UPDATE pieces p SET title = v.title, hook_text = COALESCE(v.hook, p.hook_text), video_url = COALESCE(v.video, p.video_url), thumbnail_url = COALESCE(v.thumbnail, p.thumbnail_url), post_url = COALESCE(v.url, p.post_url), airtable_status = v.status, updated_at = now() FROM jsonb_to_recordset($1::jsonb) AS v(airtable_id text, title text, hook text, video text, thumbnail text, url text, status text) WHERE p.airtable_rec_id = v.airtable_id`, [JSON.stringify(youtubeUpdates)]);
        updated += result.rowCount;
      }
    }

    const x = readRecords(rawFile('mcp-airtable-list_records-1792235854858.txt'));
    const xUpdates = [];
    for (const record of x) {
      const fields = record.fields || {};
      const post = text(fields.Tweet) || text(fields.Post) || text(fields['Content Idea']);
      if (!post) continue;
      xUpdates.push({ airtableId: record.id, title: post, fields, status: text(fields.Status) });
    }
    if (xUpdates.length) {
      const result = await db.query('UPDATE pieces p SET title = v.title, airtable_fields = v.fields, airtable_status = v.status, updated_at = now() FROM jsonb_to_recordset($1::jsonb) AS v(airtable_id text, title text, fields jsonb, status text) WHERE p.airtable_rec_id = v.airtable_id', [JSON.stringify(xUpdates)]);
      updated += result.rowCount;
    }

    await db.query('COMMIT');
    console.log(JSON.stringify({ updated, carousels, slides }));
  } catch (error) {
    await db.query('ROLLBACK');
    throw error;
  } finally {
    await db.end();
  }
}

main().catch((error) => { console.error(error); process.exit(1); });
