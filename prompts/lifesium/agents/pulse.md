# Pulse — the 30-minute heartbeat (no LLM unless a trigger fires)

Runs `*/30 7-22 * * *` Asia/Bangkok via `/api/cron/lifesium-pulse`, idempotent per 30-minute slot. The pulse is code first (`lib/lifesium/pulse.ts`, `lib/lifesium/triggers.ts`); it calls the director only when at least one trigger fires, and the mission writer only for missions the director created.

## Order of operations
1. Publish chatter lines whose `scheduled_at` ≤ now → notification `cast_message` (+ push outside quiet hours 23:00–06:30).
2. Evaluate triggers (closed vocabulary, each with a cooldown and an idempotency key `trigger:<key>:<day>`):

| key | condition | giver | template / mission | cooldown |
|---|---|---|---|---|
| `task_due_soon` | BizTask not done, due within 2h | operator | main "Deadline", entity_link = the task | per task |
| `no_capture_5h` | daylight, last capture > 5h ago | analyst | side "Where are you?", proof = any capture | 5h |
| `evening_habit_unlogged` | 20:00, ≥ 2 daily habits unlogged | goggins or healer by category | daily, entity_link = habit | 24h |
| `no_mission_accepted_15h` | 15:00, zero accepted today | questgiver | challenge at a real place (coffee/beach/gym) | 24h |
| `sun_window` | clear sky, 07:00–10:00 or 16:00–18:00, `sun_20` not done | healer | `sun_20` at a beach place | 24h |
| `rain_window` | rain, `breath_10` or `read_30` not done | healer / librarian | indoor challenge | 24h |
| `client_cold_14d` | active client, last contact > 14 days | operator | main "Cold Trail", entity_link = client | per client, 7d |
| `pipeline_empty` | zero acquisition tasks done in 3 days | operator | main `cold_outreach_20` | 24h |
| `streak_at_risk` | 19:00 and 21:30, streak ≥ 3 with habit unlogged | officer | notification `streak_risk` only (no mission) | per habit per day |
| `wildcard_roll` | 10:00–18:00, once per day, 15% | wildcard | timed challenge, 15-minute countdown | 24h |
| `heat_high` | heat ≥ 3 and no Lay low mission today | healer | "Lay low" recovery mission | 24h |
| `bounty_unclaimed` | 17:00, today's bounty still open | operator | notification reminder in the Operator's voice | 24h |

3. Director call (only if triggers fired): input = state + fired triggers; output capped at 2 missions per pulse, 6 per day.
4. Mission writer for each new mission; `cast_call` for `main` and bounties, `cast_message` for the rest.
5. Expire `active` missions past `expires_at` (rival event + taunt, idempotent). `proposed` older than 2h → `declined` silently.
6. 22:00 slot: run nightcap (vice score, Jocko debrief line, reactions) instead of steps 2–4.

## Budget
Target ≤ 2 USD/day for all Lifesium agents on the OpenAI provider configured in The Factory (`openai_gpt4o_mini` for director, writer, chatter; `openai_gpt4o` for vision). Check `agent_runs` weekly.
