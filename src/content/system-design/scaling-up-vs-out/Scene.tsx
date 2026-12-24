"use client";

import { useRef, useState } from "react";
import { useTicker } from "@/components/scene/useTicker";
import { Choice, Metric, Slider, Toggle } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { Sparkline } from "@/components/scene/Sparkline";
import { ClusterView, CH, CW, type ServerLook } from "@/components/scene/ClusterView";
import { capacity, initialCluster, stats, tick, type ClusterParams, type ClusterState } from "@/components/scene/clusterSim";

type Mode = "up" | "out";
type Preset = { mode: Mode; size: number; count: number; rate: number; fail: boolean };

/** Relative price of one machine of each size, compared with the small one. Bigger costs more per unit of power. */
const SIZE_COST: Record<number, number> = { 1: 1, 2: 2.2, 4: 5, 8: 12 };
const SIZES = [1, 2, 4, 8];
const SLOTS = 2; // slots in a small machine
const WORK = 500; // ms per request

const STEPS: (StoryStep & { preset: Preset })[] = [
  {
    title: "One server, almost full",
    caption: (
      <>
        A small server with 2 slots can finish about <b>4 requests per second</b>. Today 3.5 arrive. It copes, just.
      </>
    ),
    preset: { mode: "up", size: 1, count: 1, rate: 3.5, fail: false },
  },
  {
    title: "Traffic doubles",
    caption: (
      <>
        Your app gets popular: <b>7 req/s</b>. The server can still only finish 4, so the queue grows and requests start
        timing out. You need more capacity.
      </>
    ),
    preset: { mode: "up", size: 1, count: 1, rate: 7, fail: false },
  },
  {
    title: "Scale up: a bigger machine",
    caption: (
      <>
        Swap it for a machine <b>twice the size</b> (4 slots). Capacity doubles to 8, the queue drains. Nothing else
        changed: same code, one machine. It costs a bit more than twice as much.
      </>
    ),
    preset: { mode: "up", size: 2, count: 1, rate: 7, fail: false },
  },
  {
    title: "Bigger gets pricey, then stops",
    caption: (
      <>
        Traffic reaches <b>20 req/s</b>. The 8× machine handles it, but costs <b>12×</b> the small one. And 8× is the
        biggest we can buy: past 32 req/s there&apos;s nowhere left to go.
      </>
    ),
    preset: { mode: "up", size: 8, count: 1, rate: 20, fail: false },
  },
  {
    title: "One big machine, one big failure",
    caption: (
      <>
        The big machine crashes (or you restart it for an update). It was the <b>only</b> one, so <b>every</b> request
        fails until it&apos;s back.
      </>
    ),
    preset: { mode: "up", size: 8, count: 1, rate: 20, fail: true },
  },
  {
    title: "Scale out: more small machines",
    caption: (
      <>
        Instead, run <b>6 small servers</b> behind a <b>load balancer</b> that spreads requests across them. Capacity is
        24 req/s for a cost of 6 (+ the balancer). Need more? Add another server.
      </>
    ),
    preset: { mode: "out", size: 1, count: 6, rate: 20, fail: false },
  },
  {
    title: "One small machine dies",
    caption: (
      <>
        Server 1 crashes. The load balancer notices and stops sending it traffic. The other 5 keep serving: capacity
        drops to 20, but users barely notice.
      </>
    ),
    preset: { mode: "out", size: 1, count: 6, rate: 20, fail: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Pick a mode and find the cheapest setup that handles <b>14 req/s</b> with p95 under 2 s. Then switch on a failure:
        does it still hold?
      </>
    ),
    preset: { mode: "out", size: 1, count: 3, rate: 14, fail: false },
  },
];

const BASE = { strategy: "round-robin", healthChecks: true, timeoutMs: 6000, travelMs: 400 } as const;

function toParams(p: Preset): ClusterParams {
  const servers =
    p.mode === "up"
      ? [{ workers: SLOTS * p.size, processMs: WORK, up: !p.fail }]
      : Array.from({ length: p.count }, (_, i) => ({ workers: SLOTS, processMs: WORK, up: !(p.fail && i === 0) }));
  return { ...BASE, ratePerSec: p.rate, servers };
}

const cost = (p: Preset) => (p.mode === "up" ? SIZE_COST[p.size] : p.count + 0.5);
const secs = (ms: number) => (ms ? `${(ms / 1000).toFixed(1)} s` : "–");

export default function ScalingScene() {
  const [step, setStep] = useState(0);
  const [preset, setPreset] = useState<Preset>(STEPS[0].preset);
  const [sim, setSim] = useState<ClusterState>(() => initialCluster());
  const params = toParams(preset);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useTicker((dt) => setSim((s) => tick(s, paramsRef.current, dt)));

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, i));
    setStep(next);
    setPreset(STEPS[next].preset);
    setSim(initialCluster());
  };
  const set = <K extends keyof Preset>(k: K, v: Preset[K]) => {
    setPreset((p) => ({ ...p, [k]: v }));
    if (k === "mode" || k === "count") setSim(initialCluster());
  };

  const st = stats(sim);
  const cap = capacity(params.servers);
  const looks: ServerLook[] =
    preset.mode === "up"
      ? [{ label: preset.size === 1 ? "Small server" : `Big server (${preset.size}×)`, sub: `${SLOTS * preset.size} slots` }]
      : params.servers.map((_, i) => ({ label: `Server ${i + 1}` }));

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${CW} ${CH}`} className="block h-auto w-full" role="img" aria-label="Users sending requests to one big server or several small servers behind a load balancer">
          <ClusterView params={params} state={sim} looks={looks} balancer={preset.mode === "out" ? "round robin" : undefined} />
          <g fontSize={13} fontWeight={700} textAnchor="middle">
            <text x={400} y={24} fill="#5b6272">
              {preset.mode === "up" ? "Scaled up: one machine" : `Scaled out: ${preset.count} machines`} · capacity {cap.toFixed(0)} req/s · cost {cost(preset).toFixed(1)}×
            </text>
          </g>
        </svg>
      }
      settings={
        <>
          <Choice
            label="How to add capacity"
            value={preset.mode}
            options={[
              { value: "up", label: "Scale up" },
              { value: "out", label: "Scale out" },
            ]}
            onChange={(v) => set("mode", v)}
          />
          {preset.mode === "up" ? (
            <Choice label="Machine size" value={preset.size} options={SIZES.map((s) => ({ value: s, label: `${s}×` }))} onChange={(v) => set("size", v)} />
          ) : (
            <Slider label="Small servers" value={preset.count} min={1} max={6} onChange={(v) => set("count", v)} />
          )}
          <Slider label="Requests arriving" value={preset.rate} min={1} max={30} step={0.5} format={(v) => `${v} req/s`} onChange={(v) => set("rate", v)} />
          <Toggle label={preset.mode === "up" ? "The machine crashes" : "Server 1 crashes"} checked={preset.fail} onChange={(v) => set("fail", v)} />
        </>
      }
      metrics={
        <div className="space-y-2">
          <Sparkline label="Throughput (finished per second)" values={sim.history.map((h) => h.throughput)} format={(v) => `${v.toFixed(1)}/s`} reference={cap} referenceLabel="capacity" />
          <Sparkline label="Errors per second" values={sim.history.map((h) => h.errors)} format={(v) => `${v.toFixed(1)}/s`} />
          <div className="grid grid-cols-2 gap-2">
            <Metric label="Cost (small server = 1)" value={`${cost(preset).toFixed(1)}×`} />
            <Metric label="Capacity" value={`${cap.toFixed(0)} req/s`} tone={cap < preset.rate ? "bad" : cap < preset.rate * 1.25 ? "warn" : "good"} />
            <Metric label="p95 latency" value={secs(st.p95)} tone={st.p95 > 3000 ? "bad" : st.p95 > 1800 ? "warn" : "good"} />
            <Metric label="Failed" value={String(sim.totalFailed)} tone={sim.totalFailed ? "bad" : undefined} />
          </div>
        </div>
      }
    />
  );
}
