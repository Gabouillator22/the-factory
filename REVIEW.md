# L.Y.F.E build review

Status: local build is verified and running on port 3001. Production deployment is not complete.

| Area | Status | Evidence / limitation |
| --- | --- | --- |
| Render web + scheduler definition | Prepared | `render.yaml`; not provisioned because no Render account session is available here |
| Private admin session | Implemented | HMAC cookie, bcrypt login and middleware; automated checks pending |
| Build/type/boundary/selftest | Passed | `npm run build`, `npx tsc --noEmit`, `npm run db:check-boundary`, and `npm run lifesium:selftest` passed |
| Supabase data | Read-only checked | 13 regions, 36 keyed habits, 73 active templates, 20 active/proposed missions, 12 pulse runs; no writes/migrations |
| Upload privacy | Incomplete | Signing route needs an explicit private delivery and MIME/size enforcement review |
| Dependency security | Open | `npm audit` reports 2 moderate, 1 high, 1 critical; Next major upgrade requires compatibility review |
| Mobile/browser captures | Passed for core pages | 20 Chrome captures of Today, Map, Character, Alfred and Missions at 390/430/1024/1440; no page errors after final server restart. Local, untracked artifacts in `design-reference/screenshots/review-2026-11-17/` |
| iPhone-only behavior | Not verified | See `review/iphone-checklist.md` |
| Production | Not deployed | Render variables, GitHub-to-Render connection, and service creation are account-side steps |
| Mobile Today | Simplified | Charts and secondary KPI panels are hidden on narrow screens; bottom dock uses Today/Map/Capture/Chat/Me |
| Full app review | Partial | No axe/Lighthouse, all-route, WebKit, offline/push/device, or search evaluation in this pass |

See `SECURITY.md`, `DEPLOY.md`, and `MORNING-CHECKLIST.md` for deployment controls and remaining account setup.
