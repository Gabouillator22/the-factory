"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, Plus, X } from "lucide-react";
import { HoldButton } from "../../../components/lyfe/ui";
import { mutateLyfe } from "../../../lib/client/offline-mutations";
import { today as localToday } from "../../../lib/lifesium/clock";

type Suggestion = {
  id: string;
  title: string;
  source: "manual" | "mission" | "calendar" | "business";
  refId: string | null;
  kind: string;
  detail: string;
  slot: string;
  plannedTime: string;
  isHard?: boolean;
};
const workouts = [
  ["none", "Rest / recovery"],
  ["heavy", "Strength"],
  ["muay_thai", "Muay Thai"],
  ["swim", "Swim"],
  ["run", "Run"],
  ["ride", "Bike ride"],
];
const slots = ["morning", "midday", "afternoon", "evening"];
const tomorrowKey = () => {
  const d = new Date(`${localToday()}T12:00:00+07:00`);
  d.setDate(d.getDate() + 1);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Bangkok",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
};
export default function PlanPage() {
  const date = tomorrowKey();
  const [step, setStep] = useState(0),
    [suggestions, setSuggestions] = useState<Suggestion[]>([]),
    [items, setItems] = useState<Suggestion[]>([]),
    [body, setBody] = useState({
      wakeTime: "06:00",
      workoutType: "none",
      workoutTime: "",
      mealPlanVariant: "current",
      clothesBagReady: false,
    }),
    [draft, setDraft] = useState(""),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    let active = true;
    fetch("/api/lifesium/day/plan", { cache: "no-store" })
      .then(async (r) => {
        const b = await r.json();
        if (!r.ok) throw Error(b.error || "Could not load tomorrow.");
        if (!active) return;
        setSuggestions(b.suggestions || []);
        setBody(b.plan);
        if (b.selected?.length) setItems(b.selected);
        else
          setItems(
            (b.suggestions || []).slice(0, 5).map((x: Suggestion, i: number) => ({ ...x, isHard: i === 0 })),
          );
      })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);
  const selectedIds = useMemo(() => new Set(items.map((x) => `${x.source}:${x.refId || x.title}`)), [items]);
  function toggle(s: Suggestion) {
    setItems((prev) => {
      if (prev.some((x) => `${x.source}:${x.refId || x.title}` === `${s.source}:${s.refId || s.title}`))
        return prev.filter(
          (x) => `${x.source}:${x.refId || x.title}` !== `${s.source}:${s.refId || s.title}`,
        );
      if (prev.length >= 5) {
        setError("Choose up to five actions.");
        return prev;
      }
      setError("");
      return [...prev, { ...s, isHard: prev.length === 0 }];
    });
  }
  function shift(index: number, direction: number) {
    setItems((prev) => {
      const next = [...prev],
        to = index + direction;
      if (to < 0 || to >= next.length) return prev;
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });
  }
  function addManual() {
    const title = draft.trim();
    if (!title) return;
    if (items.length >= 5) {
      setError("Choose up to five actions.");
      return;
    }
    setItems((prev) => [
      ...prev,
      {
        id: `manual:${crypto.randomUUID()}`,
        title,
        source: "manual",
        refId: null,
        kind: "manual",
        detail: "Added by you",
        slot: "morning",
        plannedTime: "",
        isHard: prev.length === 0,
      },
    ]);
    setDraft("");
  }
  async function lock() {
    setError("");
    setBusy(true);
    try {
      const result = await mutateLyfe(
        "/api/lifesium/day/plan",
        {
          date,
          items: items.map(({ title, source, refId, slot, plannedTime, isHard }) => ({
            title,
            source,
            refId,
            slot,
            plannedTime,
            isHard,
          })),
          ...body,
        },
        { method: "PUT" },
      );
      if (result.queued) {
        setError("Saved offline · it will sync when you reconnect.");
        return;
      }
      setSaved(true);
    } catch (e: any) {
      setError(e.message || "Could not save the plan.");
    } finally {
      setBusy(false);
    }
  }
  const dateLabel = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok",
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date(`${date}T12:00:00+07:00`));
  return (
    <main className="lyfe-page lyfe-plan-page">
      <header className="lyfe-plan-head">
        <div>
          <p className="lyfe-kicker">L.Y.F.E · TOMORROW SETUP</p>
          <h1>{saved ? "Tomorrow is locked in" : "Plan tomorrow"}</h1>
          <p>{dateLabel} · Three quick steps, under 60 seconds.</p>
        </div>
        <Link href="/today" className="lyfe-plan-back">
          <ArrowLeft size={17} /> Today
        </Link>
      </header>
      {error && (
        <div className="lyfe-inline-error" role="alert">
          {error}
          <button onClick={() => setError("")} aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
      )}
      {saved ? (
        <section className="lyfe-card lyfe-plan-success">
          <span>
            <Check size={24} />
          </span>
          <h2>Mission briefing complete.</h2>
          <p>Your five actions and morning setup are saved for tomorrow.</p>
          <Link href="/today" className="lyfe-primary">
            Back to Today <ArrowRight size={17} />
          </Link>
        </section>
      ) : loading ? (
        <section className="lyfe-card">Loading your tasks, calendar and missions…</section>
      ) : (
        <>
          <nav className="lyfe-plan-steps" aria-label="Plan steps">
            {["Choose five", "Pick the hard one", "Set up your body"].map((label, i) => (
              <button key={label} className={i === step ? "active" : ""} onClick={() => setStep(i)}>
                <span>{i < step ? <Check size={15} /> : i + 1}</span>
                {label}
              </button>
            ))}
          </nav>
          {step === 0 && (
            <section className="lyfe-card lyfe-plan-card">
              <div className="lyfe-plan-title">
                <div>
                  <p className="lyfe-kicker">STEP 1 · THE FIVE</p>
                  <h2>What moves tomorrow forward?</h2>
                </div>
                <b>{items.length}/5</b>
              </div>
              <p className="lyfe-plan-copy">
                Unfinished tasks, business priorities, calendar events and active missions are gathered here.
                Put the most important first.
              </p>
              <div className="lyfe-plan-list">
                {items.map((item, i) => (
                  <article className="lyfe-plan-item" key={item.id}>
                    <span className="lyfe-plan-index">{String(i + 1).padStart(2, "0")}</span>
                    <div className="lyfe-plan-item-main">
                      <strong>{item.title}</strong>
                      <small>{item.detail || item.kind}</small>
                      <div className="lyfe-plan-controls">
                        <select
                          aria-label={`Time of day for ${item.title}`}
                          value={item.slot}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x, n) => (n === i ? { ...x, slot: e.target.value } : x)),
                            )
                          }
                        >
                          {slots.map((x) => (
                            <option key={x}>{x}</option>
                          ))}
                        </select>
                        <input
                          aria-label={`Time for ${item.title}`}
                          type="time"
                          value={item.plannedTime}
                          onChange={(e) =>
                            setItems((prev) =>
                              prev.map((x, n) => (n === i ? { ...x, plannedTime: e.target.value } : x)),
                            )
                          }
                        />
                      </div>
                    </div>
                    <div className="lyfe-plan-order">
                      <button onClick={() => shift(i, -1)} disabled={!i} aria-label="Move up">
                        <ArrowUp size={16} />
                      </button>
                      <button
                        onClick={() => shift(i, 1)}
                        disabled={i === items.length - 1}
                        aria-label="Move down"
                      >
                        <ArrowDown size={16} />
                      </button>
                    </div>
                    <button
                      className="lyfe-plan-remove"
                      onClick={() =>
                        setItems((v) => {
                          const next = v.filter((_, n) => n !== i);
                          if (v[i]?.isHard && next.length) next[0] = { ...next[0], isHard: true };
                          return next;
                        })
                      }
                      aria-label={`Remove ${item.title}`}
                    >
                      <X size={16} />
                    </button>
                  </article>
                ))}
              </div>
              <div className="lyfe-plan-suggestions">
                <p className="lyfe-kicker">SUGGESTED</p>
                {suggestions
                  .filter((s) => !selectedIds.has(`${s.source}:${s.refId || s.title}`))
                  .slice(0, 18)
                  .map((s) => (
                    <button key={s.id} onClick={() => toggle(s)} disabled={items.length >= 5}>
                      <Plus size={15} />
                      <span>
                        {s.title}
                        <small>{s.detail || s.kind}</small>
                      </span>
                    </button>
                  ))}
              </div>
              <form
                className="lyfe-plan-add"
                onSubmit={(e) => {
                  e.preventDefault();
                  addManual();
                }}
              >
                <input
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Add a task in your own words"
                  maxLength={160}
                />
                <button aria-label="Add task">
                  <Plus size={18} />
                </button>
              </form>
              <div className="lyfe-plan-footer">
                <span>{items.length} selected · no action needs a written explanation</span>
                <button className="lyfe-primary" disabled={!items.length} onClick={() => setStep(1)}>
                  Choose the hard one <ArrowRight size={17} />
                </button>
              </div>
            </section>
          )}
          {step === 1 && (
            <section className="lyfe-card lyfe-plan-card">
              <p className="lyfe-kicker">STEP 2 · ONE PRIORITY</p>
              <h2>Which one is the hard one?</h2>
              <p className="lyfe-plan-copy">
                Pick the action you’ll protect time for, even when the day gets busy.
              </p>
              <div className="lyfe-hard-list">
                {items.map((item, i) => (
                  <button
                    key={item.id}
                    className={item.isHard ? "active" : ""}
                    onClick={() => setItems((prev) => prev.map((x, n) => ({ ...x, isHard: n === i })))}
                  >
                    <span>{item.isHard ? <Check size={17} /> : String(i + 1).padStart(2, "0")}</span>
                    <strong>{item.title}</strong>
                  </button>
                ))}
              </div>
              <div className="lyfe-plan-footer">
                <button className="lyfe-quiet" onClick={() => setStep(0)}>
                  Back
                </button>
                <button className="lyfe-primary" onClick={() => setStep(2)}>
                  Set up your body <ArrowRight size={17} />
                </button>
              </div>
            </section>
          )}
          {step === 2 && (
            <section className="lyfe-card lyfe-plan-card">
              <p className="lyfe-kicker">STEP 3 · BODY & MORNING</p>
              <h2>Make the morning easy.</h2>
              <p className="lyfe-plan-copy">
                Set the wake-up, movement and one practical prep step. Your meal-plan choices will connect
                when Food arrives.
              </p>
              <div className="lyfe-plan-body">
                <label>
                  Wake-up time
                  <input
                    type="time"
                    value={body.wakeTime}
                    onChange={(e) => setBody({ ...body, wakeTime: e.target.value })}
                  />
                </label>
                <label>
                  Workout
                  <select
                    value={body.workoutType}
                    onChange={(e) => setBody({ ...body, workoutType: e.target.value })}
                  >
                    {workouts.map(([v, l]) => (
                      <option value={v} key={v}>
                        {l}
                      </option>
                    ))}
                  </select>
                </label>
                {body.workoutType !== "none" && (
                  <label>
                    Workout time
                    <input
                      type="time"
                      value={body.workoutTime}
                      onChange={(e) => setBody({ ...body, workoutTime: e.target.value })}
                    />
                  </label>
                )}
                <label className="lyfe-plan-check">
                  <input
                    type="checkbox"
                    checked={body.clothesBagReady}
                    onChange={(e) => setBody({ ...body, clothesBagReady: e.target.checked })}
                  />{" "}
                  Clothes and gym bag ready <small>+5 Bible points when completed</small>
                </label>
                <div className="lyfe-plan-meals">
                  <b>Meals</b>
                  <span>Keep current meal plan · Food integration is coming in Phase 5.</span>
                </div>
              </div>
              <div className="lyfe-plan-footer">
                <button className="lyfe-quiet" onClick={() => setStep(1)}>
                  Back
                </button>
                <HoldButton label="Hold to lock tomorrow’s plan" onConfirm={() => void lock()}>
                  {busy ? "Saving…" : "Hold to lock in"}
                </HoldButton>
              </div>
              <p className="lyfe-plan-note">
                Planning before lights out awards 10 Bible points, once per day.
              </p>
            </section>
          )}
        </>
      )}
    </main>
  );
}
