"use client";

import { useCallback, useState } from "react";
import { Metric, Toggle } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Params = { breaker: boolean; bulkhead: boolean; broken: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "A healthy feed",
    caption: (
      <>
        Each feed request takes one of the feed service&apos;s <b>6 workers</b>, calls <b>photos</b> and then{" "}
        <b>recommendations</b>, and finishes in a blink. Workers are free almost all the time.
      </>
    ),
    preset: { breaker: false, bulkhead: false, broken: false },
  },
  {
    title: "Recommendations gets slow",
    caption: (
      <>
        At 3 s, recommendations starts <b>hanging</b>: every call waits for the 1-second timeout. Each feed request now
        holds its worker for a whole second. All 6 workers fill up waiting on recommendations (amber), requests queue,
        every feed takes <b>about a second</b> and some users <b>give up</b>, even though photos is fine.
      </>
    ),
    preset: { breaker: false, bulkhead: false, broken: true },
  },
  {
    title: "Add a circuit breaker",
    caption: (
      <>
        After <b>5 failures in a row</b> the breaker <b>opens</b>: for 3 s the feed doesn&apos;t even call recommendations,
        it uses a <b>fallback</b> (popular photos) instantly. Workers are freed, and the feed stays up with slightly
        less personal picks.
      </>
    ),
    preset: { breaker: true, bulkhead: false, broken: true },
  },
  {
    title: "Half-open: is it better yet?",
    caption: (
      <>
        Every 3 s the breaker goes <b>half-open</b> and lets <b>one trial call</b> through. While recommendations is still
        broken, the trial fails and the breaker opens again. Once it&apos;s fixed (at 11 s), the trial succeeds and the
        breaker <b>closes</b>. Watch the state strip at the bottom.
      </>
    ),
    preset: { breaker: true, bulkhead: false, broken: true },
  },
  {
    title: "Bulkheads",
    caption: (
      <>
        No breaker this time, but the workers are split: <b>4 for photos, 2 for recommendations</b>. A slow
        recommendations service can only ever trap its own 2 workers. When none is free, the feed skips the picks and
        still answers. The damage is <b>contained</b>.
      </>
    ),
    preset: { breaker: false, bulkhead: true, broken: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Try breaker only, bulkhead only, and both together. Which keeps feed failures lowest? Which wastes the fewest
        worker-seconds waiting on a broken service?
      </>
    ),
    preset: { breaker: false, bulkhead: false, broken: true },
  },
];

const SIM_S = 15;
const TICK = 0.05;
const RATE = 8; // feed requests per second
const PHOTOS_S = 0.05;
const RECS_OK_S = 0.05;
const TIMEOUT_S = 1;
const BROKEN = [3, 11];
const FAILS_TO_OPEN = 5;
const COOL_S = 3;
const GIVE_UP_S = 1.2;
const ANIM_MS = 13000;

type Slot = { busy: "photos" | "recs" | null };
type Frame = { t: number; main: Slot[]; recsPool: Slot[]; queue: number; state: "CLOSED" | "OPEN" | "HALF_OPEN" };
type Run = { total: number; frames: Frame[]; failed: number; ok: number; fallbacks: number; avgLatency: number; wasted: number; states: { t: number; s: Frame["state"] }[] };

function simulate(p: Params): Run {
  type Job = { start: number; phase: "queued" | "photos" | "recs" | "done"; until: number; slot: number; recsSlot: number; trial: boolean; slow: boolean };
  const mainN = p.bulkhead ? 4 : 6;
  const recsN = p.bulkhead ? 2 : 0;
  const main: (Job | null)[] = Array(mainN).fill(null);
  const recsPool: (Job | null)[] = Array(recsN).fill(null);
  const queue: Job[] = [];
  let acc = 0;
  let failed = 0;
  let ok = 0;
  let fallbacks = 0;
  let wasted = 0;
  const lat: number[] = [];
  const br = { state: "CLOSED" as Frame["state"], fails: 0, openedAt: 0, trialOut: false };
  const frames: Frame[] = [];
  const states: Run["states"] = [];
  const broken = (t: number) => p.broken && t >= BROKEN[0] && t < BROKEN[1];

  const finish = (j: Job, t: number, usedFallback: boolean) => {
    j.phase = "done";
    ok++;
    if (usedFallback) fallbacks++;
    lat.push(t - j.start);
  };

  for (let step = 0; step <= SIM_S / TICK; step++) {
    const t = +(step * TICK).toFixed(2);
    acc += RATE * TICK;
    while (acc >= 1) {
      acc -= 1;
      queue.push({ start: t, phase: "queued", until: 0, slot: -1, recsSlot: -1, trial: false, slow: false });
    }
    if (p.breaker && br.state === "OPEN" && t - br.openedAt >= COOL_S) br.state = "HALF_OPEN";

    // progress running jobs
    main.forEach((j, i) => {
      if (!j || t < j.until) return;
      if (j.phase === "photos") {
        // photos done: now recommendations
        if (p.bulkhead) {
          const free = recsPool.findIndex((x) => !x);
          main[i] = null;
          if (free < 0) return finish(j, t, true); // no recs worker: skip picks
          j.recsSlot = free;
          recsPool[free] = j;
          j.phase = "recs";
          j.slow = broken(t);
          j.until = t + (j.slow ? TIMEOUT_S : RECS_OK_S);
          if (j.slow) wasted += TIMEOUT_S;
          return;
        }
        if (p.breaker && br.state === "OPEN") {
          main[i] = null;
          return finish(j, t, true);
        }
        if (p.breaker && br.state === "HALF_OPEN") {
          if (br.trialOut) {
            main[i] = null;
            return finish(j, t, true);
          }
          br.trialOut = true;
          j.trial = true;
        }
        j.phase = "recs";
        j.slow = broken(t);
        j.until = t + (j.slow ? TIMEOUT_S : RECS_OK_S);
        if (j.slow) wasted += TIMEOUT_S;
        return;
      }
      if (j.phase === "recs") {
        const failedCall = j.slow;
        main[i] = null;
        if (p.breaker) {
          if (failedCall) {
            br.fails++;
            if (j.trial || br.fails >= FAILS_TO_OPEN) {
              br.state = "OPEN";
              br.openedAt = t;
            }
          } else {
            br.fails = 0;
            br.state = "CLOSED";
          }
          if (j.trial) br.trialOut = false;
        }
        finish(j, t, failedCall);
      }
    });
    recsPool.forEach((j, i) => {
      if (!j || t < j.until) return;
      recsPool[i] = null;
      const failedCall = j.slow;
      finish(j, t, failedCall);
    });

    // queued requests give up after a while
    for (let i = queue.length - 1; i >= 0; i--) {
      if (t - queue[i].start > GIVE_UP_S) {
        queue.splice(i, 1);
        failed++;
      }
    }
    // start queued requests on free main workers
    for (let i = 0; i < mainN && queue.length; i++) {
      if (!main[i]) {
        const j = queue.shift()!;
        j.phase = "photos";
        j.slot = i;
        j.until = t + PHOTOS_S;
        main[i] = j;
      }
    }
    const slot = (j: Job | null): Slot => ({ busy: j ? (j.phase === "recs" ? "recs" : "photos") : null });
    frames.push({ t, main: main.map(slot), recsPool: recsPool.map(slot), queue: queue.length, state: br.state });
    if (!states.length || states[states.length - 1].s !== br.state) states.push({ t, s: br.state });
  }
  return { total: ANIM_MS, frames, failed, ok, fallbacks, avgLatency: lat.length ? lat.reduce((a, b) => a + b, 0) / lat.length : 0, wasted, states };
}

const W = 800;
const H = 420;
const STRIP = { x: 60, y: 372, w: 700 };

export default function CircuitBreakerScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => simulate(params), [params]);
  const { run, t, restart } = useLoopRun(build, 1400);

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

  const simNow = (t / ANIM_MS) * SIM_S;
  const frame = run.frames[Math.min(run.frames.length - 1, Math.floor(simNow / TICK))];
  const recsBroken = params.broken && frame.t >= BROKEN[0] && frame.t < BROKEN[1];
  const stateColor = { CLOSED: "#1f9d63", OPEN: "#d64545", HALF_OPEN: "#c77700" };
  const xOf = (s: number) => STRIP.x + (s / SIM_S) * STRIP.w;
  const busyRecs = frame.main.filter((s) => s.busy === "recs").length + frame.recsPool.filter((s) => s.busy).length;

  const slotRow = (slots: Slot[], x: number, y: number, label: string) => (
    <g transform={`translate(${x} ${y})`}>
      <text x={0} y={-8} fontSize={10.5} fontWeight={800} fill="#8a8f9c" letterSpacing={0.5}>
        {label}
      </text>
      {slots.map((s, i) => (
        <g key={i} transform={`translate(${i * 40} 0)`}>
          <rect width={34} height={30} rx={7} fill={s.busy === "recs" ? (recsBroken ? "#fff1d6" : "#e6eeff") : s.busy === "photos" ? "#e6eeff" : "#fff"} stroke={s.busy === "recs" && recsBroken ? "#c77700" : s.busy ? "#2f6fea" : "#d9d1c3"} strokeWidth={2} />
          <text x={17} y={20} textAnchor="middle" fontSize={9.5} fontWeight={800} fill="#1f2430">
            {s.busy === "recs" ? (recsBroken ? "wait" : "recs") : s.busy === "photos" ? "pics" : ""}
          </text>
        </g>
      ))}
    </g>
  );

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="A feed service's workers, its calls to photos and recommendations, and a circuit breaker">
          {/* users + queue */}
          <g transform="translate(60 150)">
            <circle cx={0} cy={-10} r={11} fill="#e6eeff" stroke="#2f6fea" strokeWidth={2.5} />
            <path d="M-18 20 q18 -22 36 0" fill="#e6eeff" stroke="#2f6fea" strokeWidth={2.5} />
            <text x={0} y={42} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#1f2430">
              Feed requests
            </text>
            <text x={0} y={58} textAnchor="middle" fontSize={11} fontWeight={700} fill={frame.queue > 3 ? "#d64545" : "#5b6272"}>
              {frame.queue} waiting
            </text>
          </g>

          {/* feed service */}
          <g>
            <rect x={150} y={60} width={290} height={190} rx={18} fill="#fffdf8" stroke="#1f2430" strokeWidth={2.5} />
            <text x={168} y={86} fontSize={13} fontWeight={800} fill="#1f2430">
              Feed service
            </text>
            {slotRow(frame.main, 168, 122, params.bulkhead ? "WORKERS FOR PHOTOS (4)" : "WORKERS (6), SHARED BY EVERYTHING")}
            {params.bulkhead && slotRow(frame.recsPool, 168, 192, "WORKERS FOR RECS (2)")}
          </g>

          {/* dependencies */}
          <line x1={440} y1={110} x2={600} y2={100} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
          <line x1={440} y1={200} x2={600} y2={230} stroke={recsBroken ? "#f6dfb8" : "#e7e1d7"} strokeWidth={3} strokeDasharray="4 6" />
          <g transform="translate(670 100)">
            <rect x={-70} y={-30} width={140} height={60} rx={14} fill="#e6f6ef" stroke="#1f9d63" strokeWidth={2.5} />
            <text x={0} y={-4} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f2430">
              Photos
            </text>
            <text x={0} y={14} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#17784b">
              healthy, essential
            </text>
          </g>
          <g transform="translate(670 230)">
            <rect x={-70} y={-30} width={140} height={60} rx={14} fill={recsBroken ? "#fff1d6" : "#f3f6ff"} stroke={recsBroken ? "#c77700" : "#2f6fea"} strokeWidth={2.5} />
            <text x={0} y={-4} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f2430">
              Recommendations
            </text>
            <text x={0} y={14} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={recsBroken ? "#9a5b00" : "#5b6272"}>
              {recsBroken ? "hanging (1 s timeouts)" : "nice to have"}
            </text>
          </g>
          {params.breaker && (
            <g transform="translate(520 215)">
              <rect x={-40} y={-16} width={80} height={32} rx={16} fill="#fff" stroke={stateColor[frame.state]} strokeWidth={3} />
              <text x={0} y={5} textAnchor="middle" fontSize={11} fontWeight={800} fill={stateColor[frame.state]}>
                {frame.state.replace("_", "-")}
              </text>
            </g>
          )}

          {/* timeline strip */}
          <text x={STRIP.x} y={STRIP.y - 30} fontSize={11} fontWeight={800} fill="#8a8f9c" letterSpacing={0.5}>
            {params.breaker ? "BREAKER STATE OVER TIME" : "RECOMMENDATIONS OVER TIME"}
          </text>
          {params.broken && <rect x={xOf(BROKEN[0])} y={STRIP.y - 20} width={xOf(BROKEN[1]) - xOf(BROKEN[0])} height={8} rx={4} fill="#c77700" opacity={0.5} />}
          {params.broken && (
            <text x={(xOf(BROKEN[0]) + xOf(BROKEN[1])) / 2} y={STRIP.y - 24} textAnchor="middle" fontSize={10} fontWeight={700} fill="#9a5b00">
              recs broken
            </text>
          )}
          {params.breaker
            ? run.states.map((s, i) => {
                const end = run.states[i + 1]?.t ?? SIM_S;
                const shownEnd = Math.min(end, frame.t);
                if (s.t > frame.t) return null;
                return <rect key={i} x={xOf(s.t)} y={STRIP.y - 8} width={Math.max(1, xOf(shownEnd) - xOf(s.t))} height={16} fill={stateColor[s.s]} />;
              })
            : <rect x={STRIP.x} y={STRIP.y - 8} width={xOf(frame.t) - STRIP.x} height={16} fill="#e7e1d7" />}
          {[0, 5, 10, 15].map((s) => (
            <text key={s} x={xOf(s)} y={STRIP.y + 24} textAnchor="middle" fontSize={10.5} fill="#5b6272">
              {s}s
            </text>
          ))}
          {params.breaker && (
            <g fontSize={10.5} fontWeight={700} transform={`translate(${STRIP.x + 420} ${STRIP.y - 30})`}>
              {(["CLOSED", "OPEN", "HALF_OPEN"] as const).map((s, i) => (
                <g key={s} transform={`translate(${i * 92} 0)`}>
                  <rect x={0} y={-8} width={10} height={10} rx={2} fill={stateColor[s]} />
                  <text x={14} y={1} fill="#1f2430">
                    {s.replace("_", "-").toLowerCase()}
                  </text>
                </g>
              ))}
            </g>
          )}
        </svg>
      }
      settings={
        <>
          <Toggle label="Recommendations breaks (3 s to 11 s)" checked={params.broken} onChange={(v) => set("broken", v)} />
          <Toggle label="Circuit breaker on recommendations" checked={params.breaker} onChange={(v) => set("breaker", v)} />
          <Toggle label="Bulkheads (separate worker pools)" checked={params.bulkhead} onChange={(v) => set("bulkhead", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Feed requests failed" value={String(run.failed)} tone={run.failed > 10 ? "bad" : run.failed ? "warn" : "good"} />
          <Metric label="Served with a fallback" value={String(run.fallbacks)} tone={run.fallbacks ? "warn" : undefined} />
          <Metric label="Average feed time" value={`${Math.round(run.avgLatency * 1000)} ms`} tone={run.avgLatency > 0.5 ? "bad" : run.avgLatency > 0.2 ? "warn" : "good"} />
          <Metric label="Workers stuck on recs now" value={String(busyRecs)} tone={busyRecs >= 5 ? "bad" : busyRecs >= 2 ? "warn" : undefined} />
        </div>
      }
    />
  );
}
