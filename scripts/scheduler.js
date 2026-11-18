require('dotenv').config({ path: '.env.local' });
const cron = require('node-cron');

const configuredUrl = process.env.FACTORY_URL || 'http://localhost:3001';
const baseUrl = /^https?:\/\//i.test(configuredUrl) ? configuredUrl : `https://${configuredUrl}`;
const secret = process.env.CRON_SECRET;
if (!secret) { console.error('CRON_SECRET is required in .env.local'); process.exit(1); }

async function trigger(path) {
  const response = await fetch(`${baseUrl}${path}`, { headers: { authorization: `Bearer ${secret}` } });
  console.log(new Date().toISOString(), path, response.status);
}

const jobs = [
  ['*/15 * * * *', '/api/cron/calendar-sync'],
  ['0 8 * * 0', '/api/cron/lifesium-weekly'],
  ['2 6 * * *', '/api/cron/lifesium-director'],
  ['*/30 7-22 * * *', '/api/cron/lifesium-pulse'],
  ['0 4 * * *', '/api/cron/lifesium-day-close'],
  ['* * * * *', '/api/cron/lifesium-day-reminders'],
  ['* * * * *', '/api/cron/lifesium-push'],
  ['*/30 * * * *', '/api/cron/lifesium-newsroom'],
  ['0 6 * * *', '/api/cron/daily-brief'],
  ['*/15 * * * *', '/api/cron/score-pending-ideas'],
  ['*/30 * * * *', '/api/cron/analyze-fresh-scrapes'],
  ['0 20 * * 0', '/api/cron/recycle-winners'],
  ['0 * * * *', '/api/cron/schedule-approved'],
  ['* * * * *', '/api/cron/dm-process'],
  ['* * * * *', '/api/cron/dm-outbound'],
  ['0 8 * * *', '/api/cron/instagram-token-refresh'],
];
for (const [schedule, path] of jobs) cron.schedule(schedule, () => trigger(path).catch((error) => console.error(path, error)), { timezone: 'Asia/Bangkok' });
console.log(`The Factory scheduler running at ${baseUrl} (Asia/Bangkok). ${jobs.length} jobs registered.`);
