"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Policy = "unbounded" | "bounded" | "priority";
type Params = { policy: Policy; backpressure: boolean; surge: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "Normal load",
    caption: (
      <>
        Snip&apos;s photo service handles about <b>10 requests a second</b> (dashed line). Normally about 7 arrive, so
        every request is answered quickly (green follows blue).
      </>
    ),
    preset: { policy: "unbounded", backpressure: false, surge: false },
  },
  {
    title: "A surge, and a queue with no limit",
    caption: (
      <>
        A viral post doubles the traffic for a few seconds (shaded). The service <b>queues everything</b>. The queue
        grows, waits grow past the <b>2-second timeout</b>, and the service spends its time answering requests whose
        callers already left. Green, <b>answered in time</b>, collapses.
      </>
    ),
    preset: { policy: "unbounded", backpressure: false, surge: true },
  },
  {
    title: "Bound the queue",
    caption: (
      <>
        Now the queue holds at most <b>8 requests</b>. When it&apos;s full, new requests get an immediate{" "}
        <b>503</b> (amber). Those users get a fast &quot;try again&quot;, and every request that <i>is</i> accepted is
        answered in time. The service stays useful at full speed.
      </>
    ),
    preset: { policy: "bounded", backpressure: false, surge: true },
  },
  {
    title: "Shed by priority",
    caption: (
      <>
        Not all requests matter equally. Under pressure, the service drops <b>analytics</b> first, then{" "}
        <b>feed refreshes</b>, and always admits <b>checkout</b>. Check the metrics: checkout stays at 100% through the
        surge.
      </>
    ),
    preset: { policy: "priority", backpressure: false, surge: true },
  },
  {
    title: "Back pressure",
    caption: (
      <>
        Finally the rejections carry a <b>Retry-After</b>, and well-behaved clients <b>slow down</b> when they get one.
        The incoming load (blue) bends down towards what the service can actually do, and fewer requests need rejecting
        at all.
      </>
    ),
    preset: { policy: "priority", backpressure: true, surge: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Compare all three policies during the surge, with and without back pressure. Which keeps the most requests answered
        in time? Which protects checkout?
      </>
    ),
    preset: { policy: "unbounded", backpressure: false, surge: true },
  },
];

const SIM_S = 16;
const TICK = 0.05;
const CAP = 10;
const BASE = 7;
const SURGE = [3, 10];
const DEADLINE = 2;
const QMAX = 8;
const ANIM_MS = 12000;
type Kind = "checkout" | "feed" | "analytics";
const RANK: Record<Kind, number> = { checkout: 0, feed: 1, analytics: 2 };

type Point = { t: number; load: number; good: number; rejected: number; queue: number };
type Run = { total: number; points: Point[]; checkout: { ok: number; total: number }; inTime: number; rejected: number; wasted: number; maxWait: number };

function simulate(p: Params): Run {
  const queue: { at: number; kind: Kind }[] = [];
  let acc = 0;
  let capAcc = 0;
  let mult = 1; // back pressure: how much clients slow down
  const ev: { t: number; k: "load" | "good" | "rej" }[] = [];
  const points: Point[] = [];
  const checkout = { ok: 0, total: 0 };
  let inTime = 0;
  let rejected = 0;
  let wasted = 0;
  let maxWait = 0;
  let n = 0;
  for (let step = 0; step <= SIM_S / TICK; step++) {
    const t = +(step * TICK).toFixed(2);
    const surge = p.surge && t >= SURGE[0] && t < SURGE[1];
    const rate = (surge ? BASE * 2.4 : BASE) * mult;
    acc += rate * TICK;
    let rejectedNow = 0;
    while (acc >= 1) {
      acc -= 1;
      n++;
      const kind: Kind = n % 10 === 0 ? "checkout" : n % 10 < 4 ? "analytics" : "feed";
      if (kind === "checkout") checkout.total++;
      ev.push({ t, k: "load" });
      let admit = true;
      if (p.policy === "bounded" && queue.length >= QMAX) admit = false;
      if (p.policy === "priority") {
        // stricter for less important work as the queue fills
        const limit = kind === "checkout" ? Infinity : kind === "feed" ? QMAX : QMAX / 2;
        admit = queue.length < limit;
      }
      if (admit) queue.push({ at: t, kind });
      else {
        rejected++;
        rejectedNow++;
        ev.push({ t, k: "rej" });
      }
    }
    if (p.policy === "priority") queue.sort((a, b) => RANK[a.kind] - RANK[b.kind] || a.at - b.at);
    capAcc += CAP * TICK;
    while (capAcc >= 1 && queue.length) {
      const job = queue.shift()!;
      const wait = t - job.at;
      // with shedding on, work that's already past its deadline is dropped for free: its caller is gone
      if (p.policy !== "unbounded" && wait > DEADLINE) {
        rejected++;
        continue;
      }
      capAcc -= 1;
      maxWait = Math.max(maxWait, wait);
      if (wait <= DEADLINE) {
        inTime++;
        ev.push({ t, k: "good" });
        if (job.kind === "checkout") checkout.ok++;
      } else wasted++;
    }
    if (!queue.length) capAcc = Math.min(capAcc, 1);
    if (p.backpressure) mult = rejectedNow > 0 ? Math.max(0.45, mult - 0.06) : Math.min(1, mult + 0.01);
    if (step % 5 === 0) {
      const recent = ev.filter((e) => e.t > t - 1);
      points.push({ t, load: recent.filter((e) => e.k === "load").length, good: recent.filter((e) => e.k === "good").length, rejected: recent.filter((e) => e.k === "rej").length, queue: queue.length });
    }
  }
  return { total: ANIM_MS, points, checkout, inTime, rejected, wasted, maxWait };
}

const W = 800;
const H = 420;
const PLOT = { x: 60, y: 50, w: 560, h: 260 };
const YMAX = 25;
const xOf = (t: number) => PLOT.x + (t / SIM_S) * PLOT.w;
const yOf = (v: number) => PLOT.y + PLOT.h - (Math.min(v, YMAX) / YMAX) * PLOT.h;

export default function BackpressureScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => simulate(params), [params]);
  const { run, t, restart } = useLoopRun(build, 1600);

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
  const line = (k: "load" | "good" | "rejected") => shown.map((p, i) => `${i ? "L" : "M"}${xOf(p.t)},${yOf(p[k])}`).join(" ");
  const last = shown.at(-1);
  const q = last?.queue ?? 0;
  const qShown = Math.min(q, 30);

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Incoming load, requests answered in time and rejections during a traffic surge">
          {params.surge && <rect x={xOf(SURGE[0])} y={PLOT.y} width={xOf(SURGE[1]) - xOf(SURGE[0])} height={PLOT.h} fill="#c2389a" opacity={0.06} />}
          {params.surge && (
            <text x={(xOf(SURGE[0]) + xOf(SURGE[1])) / 2} y={PLOT.y - 8} textAnchor="middle" fontSize={11} fontWeight={800} fill="#a12a7f">
              surge
            </text>
          )}
          {[0, 5, 10, 15, 20, 25].map((v) => (
            <g key={v}>
              <line x1={PLOT.x} x2={PLOT.x + PLOT.w} y1={yOf(v)} y2={yOf(v)} stroke="#efe9df" />
              <text x={PLOT.x - 8} y={yOf(v) + 4} textAnchor="end" fontSize={11} fill="#5b6272">
                {v}
              </text>
            </g>
          ))}
          {[0, 4, 8, 12, 16].map((s) => (
            <text key={s} x={xOf(s)} y={PLOT.y + PLOT.h + 18} textAnchor="middle" fontSize={11} fill="#5b6272">
              {s}s
            </text>
          ))}
          <text x={PLOT.x} y={PLOT.y - 24} fontSize={12} fontWeight={800} fill="#1f2430">
            requests per second
          </text>
          <line x1={PLOT.x} x2={PLOT.x + PLOT.w} y1={yOf(CAP)} y2={yOf(CAP)} stroke="#5b6272" strokeWidth={2} strokeDasharray="6 5" />
          <path d={line("load")} fill="none" stroke="#2f6fea" strokeWidth={2.5} />
          <path d={line("rejected")} fill="none" stroke="#c77700" strokeWidth={2.5} />
          <path d={line("good")} fill="none" stroke="#1f9d63" strokeWidth={2.5} />
          {last && <line x1={xOf(last.t)} x2={xOf(last.t)} y1={PLOT.y} y2={PLOT.y + PLOT.h} stroke="#1f2430" opacity={0.25} />}

          <g fontSize={11.5} fontWeight={700} transform={`translate(${PLOT.x} ${PLOT.y + PLOT.h + 46})`}>
            {[
              { c: "#2f6fea", t: "arriving" },
              { c: "#1f9d63", t: "answered in time" },
              { c: "#c77700", t: "rejected fast (503)" },
              { c: "#5b6272", t: "what it can handle", dash: true },
            ].map((l, i) => (
              <g key={l.t} transform={`translate(${[0, 100, 240, 400][i]} 0)`}>
                <line x1={0} x2={16} y1={-4} y2={-4} stroke={l.c} strokeWidth={2.5} strokeDasharray={l.dash ? "5 4" : undefined} />
                <text x={22} y={0} fill="#1f2430">
                  {l.t}
                </text>
              </g>
            ))}
          </g>

          {/* the queue */}
          <g transform="translate(660 60)">
            <text x={0} y={0} fontSize={11} fontWeight={800} fill="#8a8f9c" letterSpacing={0.5}>
              QUEUE
            </text>
            <rect x={0} y={10} width={110} height={250} rx={12} fill="#fffdf8" stroke={params.policy === "unbounded" ? "#d9d1c3" : "#c2389a"} strokeWidth={2} strokeDasharray={params.policy === "unbounded" ? "5 4" : undefined} />
            {params.policy !== "unbounded" && (
              <>
                <line x1={0} x2={110} y1={260 - QMAX * 8} y2={260 - QMAX * 8} stroke="#c2389a" strokeWidth={2} />
                <text x={55} y={256 - QMAX * 8} textAnchor="middle" fontSize={10} fontWeight={800} fill="#a12a7f">
                  limit {QMAX}
                </text>
              </>
            )}
            {Array.from({ length: qShown }).map((_, i) => (
              <rect key={i} x={14} y={250 - i * 8} width={82} height={6} rx={2} fill={i >= QMAX ? "#d64545" : "#2f6fea"} opacity={0.8} />
            ))}
            <text x={55} y={284} textAnchor="middle" fontSize={12} fontWeight={800} fill={q > QMAX ? "#d64545" : "#1f2430"}>
              {q} waiting{q > 30 ? " (+)" : ""}
            </text>
            <text x={55} y={300} textAnchor="middle" fontSize={10.5} fill="#5b6272">
              {params.policy === "unbounded" ? "no limit" : params.policy === "bounded" ? "full → 503" : "drops low priority first"}
            </text>
          </g>
        </svg>
      }
      settings={
        <>
          <Choice
            label="When more arrives than the service can handle"
            value={params.policy}
            options={[
              { value: "unbounded", label: "Queue everything" },
              { value: "bounded", label: "Bounded queue" },
              { value: "priority", label: "Shed by priority" },
            ]}
            onChange={(v) => set("policy", v)}
          />
          <Toggle label="Back pressure (clients slow down on 503)" checked={params.backpressure} onChange={(v) => set("backpressure", v)} />
          <Toggle label="Traffic surge" checked={params.surge} onChange={(v) => set("surge", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Answered in time" value={String(run.inTime)} tone="good" />
          <Metric label="Wasted (answered too late)" value={String(run.wasted)} tone={run.wasted > 10 ? "bad" : run.wasted ? "warn" : "good"} />
          <Metric label="Checkout success" value={`${run.checkout.total ? Math.round((run.checkout.ok / run.checkout.total) * 100) : 100}%`} tone={run.checkout.ok === run.checkout.total ? "good" : "bad"} />
          <Metric label="Longest wait in queue" value={`${run.maxWait.toFixed(1)} s`} tone={run.maxWait > DEADLINE ? "bad" : run.maxWait > 1 ? "warn" : "good"} />
        </div>
      }
    />
  );
}
