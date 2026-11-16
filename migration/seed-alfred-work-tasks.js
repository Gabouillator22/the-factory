// Idempotent starter backlog for the Factory/Lifesium workstream.
const { connect } = require('./_db');

const tasks = [
  ['offer-one-liner','Write the one-sentence promise for The Factory','State who it serves, the painful job it solves, and the result in plain language.',1,'haute'],
  ['mvp-boundary','Lock the first paid MVP boundary','List what the first release includes, what waits, and the acceptance checks for each core flow.',1,'haute'],
  ['google-oauth-setup','Create the Google OAuth web client','Register the app in Google Cloud Console and add the exact local and production callback URLs.',2,'haute'],
  ['calendar-connection','Connect and verify the primary Google Calendar','Complete OAuth, pick the writable calendar, then create and edit one test event from Lifesium.',3,'haute'],
  ['calendar-privacy','Review Calendar scopes and privacy copy','Document the event read/write permission and explain how to disconnect and remove stored tokens.',4,'normale'],
  ['restore-checklist','Write the Supabase recovery checklist','Record backup location, restore steps, project IDs, and a quarterly recovery reminder.',4,'haute'],
  ['production-env-map','Inventory production environment variables','List required keys by service and confirm local, preview, and production values are configured without exposing them.',5,'haute'],
  ['onboarding-flow','Draft a 10-minute first-run onboarding','Guide a new user through goals, timezone, calendar, first task, and first verified mission.',6,'haute'],
  ['onboarding-empty-states','Review empty states in the first-run path','Make Calendar, Tasks, Missions, and Newsroom useful before the user has any history.',7,'normale'],
  ['positioning-page','Write the product landing-page copy','Explain the business OS and personal game loop with specific examples and no unsupported claims.',8,'haute'],
  ['pricing-research','Compare three pricing models with real alternatives','Capture competitor prices, target buyer, expected usage, and a recommended starting tier.',9,'normale'],
  ['lead-list','Build a list of 25 likely design partners','Add company, contact, fit reason, source, and next action; do not send automated outreach.',10,'haute'],
  ['discovery-script','Prepare the customer-discovery interview guide','Write 8 questions about current workflow, tools, failed attempts, urgency, and willingness to pay.',10,'normale'],
  ['interviews-five','Book five design-partner interviews','Use the lead list to request short interviews and record outcomes in the CRM.',12,'haute'],
  ['demo-script','Write and record a 3-minute product demo','Show the live board, tasks, Calendar, a mission, and the Alfred assistant using realistic sample data.',13,'haute'],
  ['demo-feedback','Turn demo feedback into a prioritized change list','Separate repeated user pain from one-off preferences and assign an owner and next step.',15,'normale'],
  ['first-week-content','Plan one week of launch content','Draft three practical posts and one short demo clip from genuine product work.',7,'normale'],
  ['build-in-public-post','Publish a short build update','Share one concrete problem solved in The Factory and invite relevant people to the demo.',9,'normale'],
  ['case-study-template','Create a one-page customer case-study template','Capture before state, workflow change, measured result, quote permission, and evidence.',11,'normale'],
  ['weekly-kpis','Choose the weekly product and sales KPIs','Track activation, first completed task, returning users, interviews, qualified pipeline, and paid conversions.',5,'haute'],
  ['activation-event-map','Define product activation events','Name the events that show a user connected Calendar, set a goal, created a task, and completed a mission.',8,'normale'],
  ['support-inbox','Create a simple user feedback and support loop','Choose one inbox, write response-time expectations, and add a triage task template.',14,'normale'],
  ['security-review','Review admin access and data retention','Check who can access production, what sensitive data is stored, and how a user can disconnect integrations.',16,'haute'],
  ['calendar-conflicts','Define Calendar conflict handling','Decide how the app surfaces overlaps before Alfred schedules or moves an event.',17,'normale'],
  ['alfred-action-policy','Write the allowed action policy for Alfred','Keep tool calls typed and bounded; require a preview before Calendar writes, mission rewards, or goal changes.',18,'haute'],
  ['alfred-memory','Choose what Alfred may remember','Separate durable preferences from temporary chat and give the user a clear way to inspect or erase memory.',19,'normale'],
  ['launch-checklist','Build the private beta launch checklist','Include data backup, billing, onboarding, support, analytics, rollback, and owner for each item.',21,'haute'],
  ['beta-cohort','Invite the first five beta users','Send personal invitations only after the onboarding path is usable and support is ready.',24,'haute'],
  ['weekly-review','Run a weekly product and pipeline review','Close stale tasks, review user feedback and cash, then choose the three outcomes for next week.',26,'normale'],
  ['next-sprint','Plan the next two-week sprint from evidence','Prioritize the biggest activation or retention issue found in the beta; defer low-signal features.',28,'normale'],
];

function localDate(offset) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date());
  const y = Number(p.find(x => x.type === 'year').value), m = Number(p.find(x => x.type === 'month').value), d = Number(p.find(x => x.type === 'day').value);
  return new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10) + 'T10:00:00+07:00';
}
(async () => {
  const db = await connect();
  try {
    let inserted = 0;
    for (const [key, title, description, days, priority] of tasks) {
      const result = await db.query(`INSERT INTO biz_tasks (id,titre,description,statut,priorite,source,echeance,created_at,updated_at) VALUES ($1,$2,$3,'a_faire',$4,'agent',$5,now(),now()) ON CONFLICT (id) DO NOTHING`, [`alfred-work-${key}`, title, description, priority, localDate(days)]);
      inserted += result.rowCount || 0;
    }
    console.log(`Alfred work backlog ready: ${inserted} new tasks, ${tasks.length} total in the seed.`);
  } finally { await db.end(); }
})().catch(error => { console.error(error.message); process.exitCode = 1; });
