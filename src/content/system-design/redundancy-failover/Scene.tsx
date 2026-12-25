"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import type { Flight, Pt } from "@/components/scene/path";
import { Flights, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Mode = "single" | "ap" | "aa";
type Params = { mode: Mode; cold: boolean; event: "crash" | "partition"; witness: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "No spare",
    caption: (
      <>
        Snip&apos;s database runs on <b>one node</b>. At 3 seconds it <b>crashes</b>. Every request fails from then on,
        until a person notices, gets paged and fixes it. That could be minutes or hours.
      </>
    ),
    preset: { mode: "single", cold: false, event: "crash", witness: false },
  },
  {
    title: "A hot standby takes over",
    caption: (
      <>
        Add a <b>standby</b> that receives every change and sends <b>heartbeats</b> back and forth with the primary. When
        the primary dies, the standby notices after <b>3 missed heartbeats</b>, promotes itself and takes the traffic.
        Downtime: a few seconds.
      </>
    ),
    preset: { mode: "ap", cold: false, event: "crash", witness: false },
  },
  {
    title: "A cold standby is slower",
    caption: (
      <>
        A <b>cold</b> standby isn&apos;t running: on failover it must start up, load data and warm its caches. The same
        crash now costs <b>much longer</b>. Downtime = detection time + promotion time.
      </>
    ),
    preset: { mode: "ap", cold: true, event: "crash", witness: false },
  },
  {
    title: "Active-active",
    caption: (
      <>
        Both nodes serve traffic all the time behind a load balancer. When A crashes, only requests already on their way
        to A fail, health checks drop A within ~2 s, and B carries everything. The catch: B must have{" "}
        <b>room for double the load</b>.
      </>
    ),
    preset: { mode: "aa", cold: false, event: "crash", witness: false },
  },
  {
    title: "False alarm: split brain",
    caption: (
      <>
        This time A doesn&apos;t crash: the <b>network between A and B breaks</b>. B stops hearing heartbeats, assumes A is
        dead and promotes itself. Now there are <b>two primaries</b> accepting different writes. That&apos;s{" "}
        <b>split brain</b>, and it corrupts data.
      </>
    ),
    preset: { mode: "ap", cold: false, event: "partition", witness: false },
  },
  {
    title: "A tie-breaker",
    caption: (
      <>
        Add a small <b>witness</b> node and require a <b>majority</b> to be primary. B can&apos;t see A, but the witness
        still can, so B is outvoted and <b>stays a standby</b>. One primary, no conflicting writes.
      </>
    ),
    preset: { mode: "ap", cold: false, event: "partition", witness: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Compare downtime for each setup when the primary crashes. Then try the network break with and without the witness.
        Which setup would you choose for a database? For stateless app servers?
      </>
    ),
    preset: { mode: "ap", cold: true, event: "crash", witness: false },
  },
];

const W = 800;
const H = 420;
const USERS: Pt = { x: 70, y: 210 };
const LB: Pt = { x: 250, y: 210 };
const A: Pt = { x: 520, y: 110 };
const B: Pt = { x: 520, y: 310 };
const WIT: Pt = { x: 710, y: 210 };
const SCALE = 700; // animation ms per simulated second
const RUN_S = 14;
const EVENT_AT = 3;
const HB = 1; // heartbeat every second
const MISSES = 3;

type Timeline = {
  aDown: number;
  bPrimaryAt: number;
  bServingAt: number;
  lbDropsAAt: number;
  splitBrainAt: number;
};

function timeline(p: Params): Timeline {
  const detect = EVENT_AT + MISSES * HB;
  if (p.mode === "single") return { aDown: EVENT_AT, bPrimaryAt: Infinity, bServingAt: Infinity, lbDropsAAt: Infinity, splitBrainAt: Infinity };
  if (p.mode === "aa") return { aDown: EVENT_AT, bPrimaryAt: 0, bServingAt: 0, lbDropsAAt: EVENT_AT + 2, splitBrainAt: Infinity };
  if (p.event === "partition") {
    if (p.witness) return { aDown: Infinity, bPrimaryAt: Infinity, bServingAt: Infinity, lbDropsAAt: Infinity, splitBrainAt: Infinity };
    return { aDown: Infinity, bPrimaryAt: detect, bServingAt: detect + 1, lbDropsAAt: Infinity, splitBrainAt: detect + 1 };
  }
  const promote = p.cold ? 6 : 1;
  return { aDown: EVENT_AT, bPrimaryAt: detect, bServingAt: detect + promote, lbDropsAAt: Infinity, splitBrainAt: Infinity };
}

type Req = { at: number; to: "A" | "B" | "none"; ok: boolean };
type Run = { total: number; flights: Flight[]; reqs: Req[]; tl: Timeline; conflicts: number[] };

function buildRun(p: Params): Run {
  const tl = timeline(p);
  const flights: Flight[] = [];
  const reqs: Req[] = [];
  const conflicts: number[] = [];
  let k = 0;
  const ms = (s: number) => s * SCALE;
  const hop = 0.5;
  let rr = 0;
  for (let s = 0.3; s < RUN_S - 1; s += 0.35) {
    let to: Req["to"];
    let ok: boolean;
    if (p.mode === "aa") {
      const aAlive = s < tl.aDown;
      const lbKnowsA = s < tl.lbDropsAAt;
      to = lbKnowsA ? (rr++ % 2 === 0 ? "A" : "B") : "B";
      ok = to === "B" || aAlive;
    } else if (p.mode === "single") {
      to = "A";
      ok = s < tl.aDown;
    } else if (p.event === "partition") {
      // after split brain, the load balancer/clients reach whichever claims to be primary
      to = s >= tl.splitBrainAt ? (rr++ % 2 === 0 ? "A" : "B") : "A";
      ok = true;
      if (s >= tl.splitBrainAt && to === "B") conflicts.push(s);
    } else {
      if (s < tl.aDown) {
        to = "A";
        ok = true;
      } else if (s >= tl.bServingAt) {
        to = "B";
        ok = true;
      } else {
        to = "A";
        ok = false;
      }
    }
    const target = to === "A" ? A : B;
    const path: Pt[] = [{ x: USERS.x + 30, y: USERS.y - 8 }, { x: LB.x - 40, y: LB.y - 8 }, { x: LB.x + 40, y: LB.y - 8 }, { x: target.x - 70, y: target.y }];
    flights.push({ id: `q${k++}`, start: ms(s), dur: ms(hop), path, label: p.event === "partition" ? "write" : "query", color: PACKET_COLORS.request, lostAt: ok ? undefined : 0.92, linear: true });
    if (ok) flights.push({ id: `r${k++}`, start: ms(s + hop + 0.05), dur: ms(hop), path: [...path].reverse().map((q) => ({ x: q.x, y: q.y + 14 })), label: "ok", color: PACKET_COLORS.response, linear: true });
    reqs.push({ at: s, to, ok });
  }
  // heartbeats between A and B (and the witness)
  if (p.mode === "ap") {
    for (let s = 0.2; s < RUN_S; s += HB) {
      const linkUp = p.event !== "partition" || s < EVENT_AT;
      const aUp = s < tl.aDown;
      if (aUp && linkUp) flights.push({ id: `h${k++}`, start: ms(s), dur: ms(0.45), path: [{ x: A.x, y: A.y + 40 }, { x: B.x, y: B.y - 40 }], label: "♥", color: "#c2389a" });
      if (p.witness) {
        if (aUp) flights.push({ id: `w${k++}`, start: ms(s + 0.3), dur: ms(0.45), path: [{ x: A.x + 70, y: A.y + 10 }, { x: WIT.x - 40, y: WIT.y - 20 }], label: "♥", color: "#c2389a" });
        flights.push({ id: `v${k++}`, start: ms(s + 0.5), dur: ms(0.45), path: [{ x: B.x + 70, y: B.y - 10 }, { x: WIT.x - 40, y: WIT.y + 20 }], label: "♥", color: "#c2389a" });
      }
    }
  }
  return { total: ms(RUN_S), flights, reqs, tl, conflicts };
}

function Node({ at, name, role, down, tone }: { at: Pt; name: string; role: string; down: boolean; tone: "primary" | "standby" | "warn" }) {
  const stroke = down ? "#9a948a" : tone === "primary" ? "#2f6fea" : tone === "warn" ? "#d64545" : "#b8ad9c";
  const fill = down ? "#ece8e1" : tone === "primary" ? "#e6eeff" : tone === "warn" ? "#fdecec" : "#fff";
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <rect x={-70} y={-40} width={140} height={80} rx={16} fill={fill} stroke={stroke} strokeWidth={2.5} strokeDasharray={tone === "standby" && !down ? "6 4" : undefined} />
      <text x={0} y={-10} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
        {name}
      </text>
      <text x={0} y={12} textAnchor="middle" fontSize={11} fontWeight={700} fill={down ? "#d64545" : tone === "warn" ? "#d64545" : "#5b6272"}>
        {down ? "crashed ✕" : role}
      </text>
    </g>
  );
}

export default function FailoverScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 1200);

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

  const now = t / SCALE;
  const tl = run.tl;
  const mode = params.mode;
  const aDown = now >= tl.aDown;
  const partitioned = mode === "ap" && params.event === "partition" && now >= EVENT_AT;
  const bPrimary = mode === "aa" || now >= tl.bPrimaryAt;
  const split = now >= tl.splitBrainAt;
  const failed = run.reqs.filter((r) => !r.ok).length;
  const failedNow = run.reqs.filter((r) => !r.ok && r.at <= now).length;
  const firstFail = run.reqs.find((r) => !r.ok)?.at;
  const lastFail = [...run.reqs].reverse().find((r) => !r.ok)?.at;
  const downtime = firstFail === undefined ? 0 : mode === "single" ? RUN_S - EVENT_AT : (lastFail ?? 0) - firstFail + 0.35;

  const bRole = mode === "aa" ? "active, serving" : bPrimary ? (split ? "PRIMARY too!" : now >= tl.bServingAt ? "primary now" : "promoting…") : params.witness && partitioned ? "outvoted: stays standby" : partitioned ? "can't hear A…" : "standby (in sync)";

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="A primary and a standby with heartbeats, failing over when the primary crashes">
          <g transform={`translate(${USERS.x} ${USERS.y})`}>
            <circle cx={0} cy={-10} r={11} fill="#e6eeff" stroke="#2f6fea" strokeWidth={2.5} />
            <path d="M-18 20 q18 -22 36 0" fill="#e6eeff" stroke="#2f6fea" strokeWidth={2.5} />
            <text x={0} y={42} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
              Snip app
            </text>
          </g>
          <line x1={USERS.x + 30} y1={USERS.y} x2={LB.x - 40} y2={LB.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
          {[A, mode !== "single" ? B : null].filter(Boolean).map((n, i) => (
            <line key={i} x1={LB.x + 40} y1={LB.y} x2={n!.x - 70} y2={n!.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
          ))}
          <g transform={`translate(${LB.x} ${LB.y})`}>
            <rect x={-40} y={-30} width={80} height={60} rx={14} fill="#fbe8f3" stroke="#c2389a" strokeWidth={2.5} />
            <text x={0} y={-2} textAnchor="middle" fontSize={11} fontWeight={800} fill="#1f2430">
              {mode === "aa" ? "Load" : "Virtual"}
            </text>
            <text x={0} y={13} textAnchor="middle" fontSize={11} fontWeight={800} fill="#1f2430">
              {mode === "aa" ? "balancer" : "IP"}
            </text>
          </g>

          {mode === "ap" && (
            <g>
              <line x1={A.x} y1={A.y + 40} x2={B.x} y2={B.y - 40} stroke={partitioned ? "#d64545" : "#f0d3e6"} strokeWidth={3} strokeDasharray={partitioned ? "8 8" : undefined} />
              <text x={A.x + 14} y={(A.y + B.y) / 2 + 4} fontSize={11} fontWeight={700} fill={partitioned ? "#d64545" : "#a12a7f"}>
                {partitioned ? "✂ link broken" : "heartbeats"}
              </text>
            </g>
          )}

          <Node at={A} name="Node A" role={mode === "aa" ? "active, serving" : split ? "PRIMARY" : "primary"} down={aDown} tone={split ? "warn" : "primary"} />
          {mode !== "single" && <Node at={B} name="Node B" role={bRole} down={false} tone={split ? "warn" : bPrimary ? "primary" : "standby"} />}
          {mode === "ap" && params.witness && (
            <g>
              <line x1={A.x + 70} y1={A.y + 10} x2={WIT.x - 40} y2={WIT.y - 20} stroke="#f6dfb8" strokeWidth={3} />
              <line x1={B.x + 70} y1={B.y - 10} x2={WIT.x - 40} y2={WIT.y + 20} stroke="#f6dfb8" strokeWidth={3} />
            </g>
          )}
          {mode === "ap" && params.witness && (
            <g transform={`translate(${WIT.x} ${WIT.y})`}>
              <rect x={-40} y={-30} width={80} height={60} rx={14} fill="#fff8ea" stroke="#c77700" strokeWidth={2.5} />
              <text x={0} y={-2} textAnchor="middle" fontSize={11} fontWeight={800} fill="#1f2430">
                Witness
              </text>
              <text x={0} y={14} textAnchor="middle" fontSize={10} fill="#5b6272">
                {partitioned ? "A is alive" : "tie-breaker"}
              </text>
            </g>
          )}

          {split && (
            <g transform={`translate(${W / 2 + 60} ${H - 24})`}>
              <rect x={-190} y={-14} width={380} height={28} rx={14} fill="#fdecec" stroke="#d64545" />
              <text y={5} textAnchor="middle" fontSize={12} fontWeight={800} fill="#d64545">
                split brain: two primaries, {run.conflicts.filter((c) => c <= now).length} conflicting writes
              </text>
            </g>
          )}
          {!split && failedNow > 0 && (
            <text x={W / 2 + 60} y={H - 20} textAnchor="middle" fontSize={12} fontWeight={800} fill="#d64545">
              {failedNow} requests failed{mode === "single" && aDown ? " (and counting, until someone fixes it)" : ""}
            </text>
          )}

          <Flights flights={run.flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Choice
            label="Setup"
            value={params.mode}
            options={[
              { value: "single", label: "Single node" },
              { value: "ap", label: "Active-passive" },
              { value: "aa", label: "Active-active" },
            ]}
            onChange={(v) => set("mode", v)}
          />
          <Choice
            label="What goes wrong"
            value={params.event}
            options={[
              { value: "crash", label: "Node A crashes" },
              { value: "partition", label: "Link between A and B breaks" },
            ]}
            onChange={(v) => set("event", v)}
          />
          <Toggle label="Cold standby (has to start up)" checked={params.cold} onChange={(v) => set("cold", v)} />
          <Toggle label="Witness node (majority vote)" checked={params.witness} onChange={(v) => set("witness", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Requests failed" value={String(failed)} tone={failed > 6 ? "bad" : failed ? "warn" : "good"} />
          <Metric label="Downtime" value={mode === "single" && failed ? "until fixed" : `${downtime.toFixed(1)} s`} tone={downtime > 5 || mode === "single" ? "bad" : downtime > 0 ? "warn" : "good"} />
          <Metric label="Primaries at once (max)" value={run.tl.splitBrainAt < Infinity ? "2" : "1"} tone={run.tl.splitBrainAt < Infinity ? "bad" : "good"} />
          <Metric label="Idle spare capacity" value={mode === "ap" ? "1 node" : mode === "aa" ? "none" : "none"} />
        </div>
      }
    />
  );
}
