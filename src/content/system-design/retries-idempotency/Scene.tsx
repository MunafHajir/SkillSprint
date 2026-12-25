"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import { seeded } from "@/components/scene/path";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Policy = "wait" | "timeout" | "instant" | "backoff";
type Params = { policy: Policy; keys: boolean; hiccup: boolean; drop: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "A hiccup, and nobody gives up",
    caption: (
      <>
        Snip&apos;s app servers call the payment service 8 times a second; it can handle 12. Then it has a{" "}
        <b>3-second hiccup</b> (shaded) and handles only 2. With <b>no timeouts</b>, callers just wait: the backlog grows
        and waits stretch to <b>many seconds</b>, tying up every caller.
      </>
    ),
    preset: { policy: "wait", keys: true, hiccup: true, drop: false },
  },
  {
    title: "Add a timeout",
    caption: (
      <>
        Now every caller gives up after <b>1 second</b>. During the hiccup, calls <b>fail fast</b> (red) instead of
        hanging. Note the server still works through the abandoned requests in its queue: <b>wasted work</b> that delays
        recovery.
      </>
    ),
    preset: { policy: "timeout", keys: true, hiccup: true, drop: false },
  },
  {
    title: "Retry right away",
    caption: (
      <>
        Callers now retry failed calls <b>immediately</b>, up to 3 times. Load (blue) shoots far above capacity exactly
        when the service is weakest, and it stays overloaded <b>long after the hiccup ends</b>. That&apos;s a{" "}
        <b>retry storm</b>.
      </>
    ),
    preset: { policy: "instant", keys: true, hiccup: true, drop: false },
  },
  {
    title: "Back off, with jitter, on a budget",
    caption: (
      <>
        Retries now wait longer each time (0.3 s, 0.6 s, 1.2 s) plus a random wobble, and callers keep a{" "}
        <b>retry budget</b>: retries may add at most 10% on top of normal traffic. No storm: the service{" "}
        <b>recovers after the hiccup</b>. But retries barely rescue anything yet, because the service is still busy with
        requests nobody is waiting for.
      </>
    ),
    preset: { policy: "backoff", keys: true, hiccup: true, drop: false },
  },
  {
    title: "Retries can charge twice",
    caption: (
      <>
        Look at <b>duplicate charges</b>. A request that timed out wasn&apos;t necessarily lost: the service often
        processed it later, after the caller had already retried. Without idempotency keys, those payments ran{" "}
        <b>twice</b>.
      </>
    ),
    preset: { policy: "backoff", keys: false, hiccup: true, drop: false },
  },
  {
    title: "Idempotency keys",
    caption: (
      <>
        Each payment now carries a <b>key</b> made once and sent with every attempt. When a repeat arrives, the service
        sees the key, skips the charge and returns the saved answer. <b>Duplicates drop to zero</b>.
      </>
    ),
    preset: { policy: "backoff", keys: true, hiccup: true, drop: false },
  },
  {
    title: "Skip work nobody is waiting for",
    caption: (
      <>
        Last piece: each call carries a <b>deadline</b>, and the service <b>skips requests whose caller has already given
        up</b> instead of doing them uselessly. Its capacity goes to calls that still matter, the backlog clears fast, and
        the retries now <b>rescue almost every payment</b>.
      </>
    ),
    preset: { policy: "backoff", keys: true, hiccup: true, drop: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Compare all four policies with and without the hiccup. Which gives the fewest failed payments? Which wastes the most
        work? What do keys change?
      </>
    ),
    preset: { policy: "timeout", keys: false, hiccup: true, drop: false },
  },
];

const SIM_S = 20;
const TICK = 0.1; // seconds
const BASE = 8; // calls per second
const CAP = 12;
const CAP_HICCUP = 2;
const HICCUP = [4, 7];
const TIMEOUT = 1.0;
const RETRIES = 3;
const ANIM_MS = 11000;

type Point = { t: number; load: number; good: number; failed: number; queue: number };
type Run = { total: number; points: Point[]; ok: number; failed: number; dup: number; wasted: number; avgWait: number; maxWait: number };

function simulate(p: Params): Run {
  const rand = seeded(7);
  type Req = { start: number; attempt: number; current: number; done: boolean; failed: boolean; processed: number };
  const reqs: Req[] = [];
  const queue: { r: number; attempt: number; enq: number }[] = [];
  const retries: { r: number; at: number }[] = [];
  const timeout = p.policy === "wait" ? Infinity : TIMEOUT;
  const maxRetries = p.policy === "instant" || p.policy === "backoff" ? RETRIES : 0;
  let arriveAcc = 0;
  let capAcc = 0;
  let ok = 0;
  let failed = 0;
  let wasted = 0;
  let dup = 0;
  const waits: number[] = [];
  const points: Point[] = [];
  const window: { t: number; kind: "load" | "good" | "failed" }[] = [];
  const retryTimes: number[] = [];

  for (let step = 0; step <= SIM_S / TICK; step++) {
    const now = +(step * TICK).toFixed(2);
    // new calls
    arriveAcc += BASE * TICK;
    while (arriveAcc >= 1) {
      arriveAcc -= 1;
      reqs.push({ start: now, attempt: 1, current: now, done: false, failed: false, processed: 0 });
      queue.push({ r: reqs.length - 1, attempt: 1, enq: now });
      window.push({ t: now, kind: "load" });
    }
    // retries that are due
    for (let i = retries.length - 1; i >= 0; i--) {
      if (retries[i].at <= now) {
        const q = retries.splice(i, 1)[0];
        const r = reqs[q.r];
        r.attempt += 1;
        r.current = now;
        queue.push({ r: q.r, attempt: r.attempt, enq: now });
        window.push({ t: now, kind: "load" });
        retryTimes.push(now);
      }
    }
    // the service works through its queue
    const cap = p.hiccup && now >= HICCUP[0] && now < HICCUP[1] ? CAP_HICCUP : CAP;
    capAcc += cap * TICK;
    while (capAcc >= 1 && queue.length) {
      const job = queue.shift()!;
      const r = reqs[job.r];
      // deadlines: skip, for free, a request whose caller has already given up
      if (p.drop && now - job.enq > timeout) continue;
      capAcc -= 1;
      if (p.keys && r.processed > 0) continue; // seen this key: replay the saved answer, no new charge
      r.processed += 1;
      if (r.processed > 1) dup += 1;
      const stillWaiting = !r.done && !r.failed && job.attempt === r.attempt && now - job.enq <= timeout;
      if (stillWaiting) {
        r.done = true;
        ok += 1;
        waits.push(now - r.start);
        window.push({ t: now, kind: "good" });
      } else {
        wasted += 1;
      }
    }
    if (queue.length === 0) capAcc = Math.min(capAcc, 1);
    // callers whose current attempt timed out
    for (let i = 0; i < reqs.length; i++) {
      const r = reqs[i];
      if (r.done || r.failed || retries.some((q) => q.r === i)) continue;
      if (now - r.current > timeout) {
        // retry budget (backoff policy): retries may add at most 10% on top of normal calls
        const recentRetries = retryTimes.filter((x) => x > now - 1).length;
        const budgetOk = p.policy !== "backoff" || recentRetries < BASE * 0.1;
        if (r.attempt <= maxRetries && budgetOk) {
          const delay = p.policy === "backoff" ? 0.3 * 2 ** (r.attempt - 1) + rand() * 0.3 : 0;
          retries.push({ r: i, at: now + delay });
          r.current = Infinity;
        } else {
          r.failed = true;
          failed += 1;
          window.push({ t: now, kind: "failed" });
        }
      }
    }
    // one chart point per 0.5 s, each a rate over the last second
    if (step % 5 === 0) {
      const recent = window.filter((w) => w.t > now - 1);
      points.push({
        t: now,
        load: recent.filter((w) => w.kind === "load").length,
        good: recent.filter((w) => w.kind === "good").length,
        failed: recent.filter((w) => w.kind === "failed").length,
        queue: queue.length,
      });
    }
  }
  const waitsAll = p.policy === "wait" ? [...waits, ...reqs.filter((r) => !r.done).map((r) => SIM_S - r.start)] : waits;
  return {
    total: ANIM_MS,
    points,
    ok,
    failed,
    dup,
    wasted,
    avgWait: waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0,
    maxWait: waitsAll.length ? Math.max(...waitsAll) : 0,
  };
}

const W = 800;
const H = 420;
const PLOT = { x: 64, y: 54, w: 600, h: 260 };
const YMAX = 40;
const xOf = (t: number) => PLOT.x + (t / SIM_S) * PLOT.w;
const yOf = (v: number) => PLOT.y + PLOT.h - (Math.min(v, YMAX) / YMAX) * PLOT.h;

export default function RetriesScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => simulate(params), [params]);
  const { run, t, restart } = useLoopRun(build, 1800);

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, i));
    setStep(next);
    setParams(STEPS[next].preset);
    restart();
  };
  const set = <K extends keyof Params>(k: K, v: Params[K]) => {
    setParams((p) => ({ ...p, [k]: v }));
    restart();
  };

  const simNow = Math.min(SIM_S, (t / ANIM_MS) * SIM_S * 1.05);
  const shown = run.points.filter((p) => p.t <= simNow);
  const line = (key: "load" | "good" | "failed") => shown.map((p, i) => `${i ? "L" : "M"}${xOf(p.t)},${yOf(p[key])}`).join(" ");
  const last = shown.at(-1);
  const capPath = params.hiccup
    ? `M${xOf(0)},${yOf(CAP)} H${xOf(HICCUP[0])} V${yOf(CAP_HICCUP)} H${xOf(HICCUP[1])} V${yOf(CAP)} H${xOf(SIM_S)}`
    : `M${xOf(0)},${yOf(CAP)} H${xOf(SIM_S)}`;
  const mood = last ? (last.queue > 40 ? "drowning" : last.queue > 10 ? "busy" : "ok") : "ok";

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Load, successful calls and failures over 20 seconds, with a server hiccup">
          {params.hiccup && <rect x={xOf(HICCUP[0])} y={PLOT.y} width={xOf(HICCUP[1]) - xOf(HICCUP[0])} height={PLOT.h} fill="#d64545" opacity={0.07} />}
          {params.hiccup && (
            <text x={(xOf(HICCUP[0]) + xOf(HICCUP[1])) / 2} y={PLOT.y - 8} textAnchor="middle" fontSize={11} fontWeight={800} fill="#d64545">
              hiccup
            </text>
          )}
          {[0, 10, 20, 30, 40].map((v) => (
            <g key={v}>
              <line x1={PLOT.x} x2={PLOT.x + PLOT.w} y1={yOf(v)} y2={yOf(v)} stroke="#efe9df" />
              <text x={PLOT.x - 8} y={yOf(v) + 4} textAnchor="end" fontSize={11} fill="#5b6272">
                {v}
              </text>
            </g>
          ))}
          {[0, 5, 10, 15, 20].map((s) => (
            <text key={s} x={xOf(s)} y={PLOT.y + PLOT.h + 18} textAnchor="middle" fontSize={11} fill="#5b6272">
              {s}s
            </text>
          ))}
          <text x={PLOT.x} y={PLOT.y - 24} fontSize={12} fontWeight={800} fill="#1f2430">
            calls per second
          </text>

          <path d={capPath} fill="none" stroke="#5b6272" strokeWidth={2} strokeDasharray="6 5" />
          <path d={line("load")} fill="none" stroke="#2f6fea" strokeWidth={2.5} />
          <path d={line("good")} fill="none" stroke="#1f9d63" strokeWidth={2.5} />
          <path d={line("failed")} fill="none" stroke="#d64545" strokeWidth={2.5} />
          {last && <line x1={xOf(last.t)} x2={xOf(last.t)} y1={PLOT.y} y2={PLOT.y + PLOT.h} stroke="#1f2430" opacity={0.25} />}

          {/* legend / end labels */}
          <g fontSize={11.5} fontWeight={700}>
            {[
              { c: "#2f6fea", t: "load (calls + retries)" },
              { c: "#1f9d63", t: "answered in time" },
              { c: "#d64545", t: "failed for good" },
              { c: "#5b6272", t: "what the service can handle", dash: true },
            ].map((l, i) => (
              <g key={l.t} transform={`translate(${PLOT.x + [0, 168, 310, 438][i]} ${PLOT.y + PLOT.h + 44})`}>
                <line x1={0} x2={18} y1={0} y2={0} stroke={l.c} strokeWidth={2.5} strokeDasharray={l.dash ? "5 4" : undefined} />
                <text x={24} y={4} fill="#1f2430">
                  {l.t}
                </text>
              </g>
            ))}
          </g>

          {/* the service */}
          <g transform={`translate(${PLOT.x + PLOT.w + 66} ${PLOT.y + 110})`}>
            <rect x={-44} y={-40} width={88} height={84} rx={16} fill={mood === "drowning" ? "#fdecec" : mood === "busy" ? "#fff1d6" : "#e6eeff"} stroke={mood === "drowning" ? "#d64545" : mood === "busy" ? "#c77700" : "#2f6fea"} strokeWidth={2.5} />
            <circle cx={-12} cy={-12} r={4} fill="#1f2430" />
            <circle cx={12} cy={-12} r={4} fill="#1f2430" />
            <path d={mood === "ok" ? "M-12 4 q12 10 24 0" : "M-12 10 q12 -8 24 0"} stroke="#1f2430" strokeWidth={2.5} fill="none" strokeLinecap="round" />
            <text x={0} y={30} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#1f2430">
              queue: {last?.queue ?? 0}
            </text>
            <text x={0} y={60} textAnchor="middle" fontSize={11} fontWeight={800} fill="#1f2430">
              Payment service
            </text>
          </g>
        </svg>
      }
      settings={
        <>
          <Choice
            label="When a call is slow"
            value={params.policy}
            options={[
              { value: "wait", label: "Wait forever" },
              { value: "timeout", label: "1 s timeout" },
              { value: "instant", label: "Timeout + instant retries" },
              { value: "backoff", label: "Backoff, jitter & budget" },
            ]}
            onChange={(v) => set("policy", v)}
          />
          <Toggle label="Idempotency keys" checked={params.keys} onChange={(v) => set("keys", v)} />
            <Toggle label="Service skips requests nobody waits for (deadlines)" checked={params.drop} onChange={(v) => set("drop", v)} />
          <Toggle label="3-second hiccup" checked={params.hiccup} onChange={(v) => set("hiccup", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Payments that failed" value={String(run.failed)} tone={run.failed > 30 ? "bad" : run.failed ? "warn" : "good"} />
          <Metric label="Duplicate charges" value={String(run.dup)} tone={run.dup ? "bad" : "good"} />
          <Metric label="Wasted work (answered too late)" value={String(run.wasted)} tone={run.wasted > 30 ? "warn" : undefined} />
          <Metric label="Longest wait" value={`${run.maxWait.toFixed(1)} s`} tone={run.maxWait > 3 ? "bad" : run.maxWait > 1.5 ? "warn" : "good"} />
        </div>
      }
    />
  );
}
