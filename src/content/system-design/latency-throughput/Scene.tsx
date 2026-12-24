"use client";

import { useRef, useState } from "react";
import { useTicker } from "@/components/scene/useTicker";
import { Metric, Slider } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { Sparkline } from "@/components/scene/Sparkline";
import { ClusterView, CH, CW } from "@/components/scene/ClusterView";
import { capacity, initialCluster, stats, tick, type ClusterParams, type ClusterState } from "@/components/scene/clusterSim";

type Preset = { rate: number; workers: number; processMs: number };

const STEPS: (StoryStep & { preset: Preset })[] = [
  {
    title: "Latency: how long one request takes",
    caption: (
      <>
        One user sends a request now and then. Its <b>latency</b> is the whole trip: travel to the server, the
        <b> work</b> (a pink slot lights up), and travel back. Here that&apos;s about <b>1.3 s</b>.
      </>
    ),
    preset: { rate: 1, workers: 2, processMs: 500 },
  },
  {
    title: "Throughput: how many per second",
    caption: (
      <>
        Now 3 requests arrive every second. The server finishes <b>3 per second</b>: that&apos;s its <b>throughput</b>.
        Each request still takes the same time, because there&apos;s always a free slot.
      </>
    ),
    preset: { rate: 3, workers: 2, processMs: 500 },
  },
  {
    title: "Capacity: the most it can finish",
    caption: (
      <>
        2 slots × 0.5 s of work each = at most <b>4 requests per second</b>. That&apos;s the server&apos;s
        <b> capacity</b> (dashed line in the chart). At 3.6 req/s we&apos;re close: sometimes both slots are busy and a
        request has to <b>wait</b>. Watch p95 move away from p50.
      </>
    ),
    preset: { rate: 3.6, workers: 2, processMs: 500 },
  },
  {
    title: "Past capacity, latency explodes",
    caption: (
      <>
        Now 6 req/s arrive, but only 4 can be finished. Two extra pile up <b>every second</b>. Throughput stays stuck at
        4 while the <b>queue and latency keep growing</b>, until requests give up after 6 s and fail.
      </>
    ),
    preset: { rate: 6, workers: 2, processMs: 500 },
  },
  {
    title: "More slots: more throughput",
    caption: (
      <>
        Same 6 req/s, but the server now works on <b>4 requests at once</b>. Capacity doubles to 8, the queue drains and
        latency falls back to normal. Parallelism raises throughput.
      </>
    ),
    preset: { rate: 6, workers: 4, processMs: 500 },
  },
  {
    title: "Faster work helps both",
    caption: (
      <>
        Back to 2 slots, but each request now needs only <b>0.25 s</b> of work. Capacity is 8 again, <i>and</i> every
        request is quicker. Making each request cheaper improves <b>latency and throughput</b>.
      </>
    ),
    preset: { rate: 6, workers: 2, processMs: 250 },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Find the highest request rate this server can take before p95 latency passes 3 s. Then try to raise it: more
        slots, or faster work?
      </>
    ),
    preset: { rate: 4, workers: 2, processMs: 500 },
  },
];

const BASE: Omit<ClusterParams, "ratePerSec" | "servers"> = { strategy: "round-robin", healthChecks: true, timeoutMs: 6000, travelMs: 400 };

const toParams = (p: Preset): ClusterParams => ({ ...BASE, ratePerSec: p.rate, servers: [{ workers: p.workers, processMs: p.processMs, up: true }] });
const secs = (ms: number) => (ms ? `${(ms / 1000).toFixed(1)} s` : "–");

export default function LatencyThroughputScene() {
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
  const set = (k: keyof Preset, v: number) => setPreset((p) => ({ ...p, [k]: v }));

  const st = stats(sim);
  const cap = capacity(params.servers);
  const over = preset.rate > cap;

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 ${CH / 2 - 135} ${CW} 270`} className="block h-auto w-full" role="img" aria-label="Users sending requests to one server with a queue and work slots">
          <ClusterView params={params} state={sim} looks={[{ label: "Server", sub: `${preset.workers} slots` }]} />
          <g fontSize={13} fontWeight={700}>
            <text x={400} y={CH / 2 - 108} textAnchor="middle" fill={over ? "#a86400" : "#5b6272"}>
              {over ? `${preset.rate} req/s in, but only ${cap.toFixed(1)} can be finished` : `capacity ${cap.toFixed(1)} req/s`}
            </text>
          </g>
        </svg>
      }
      settings={
        <>
          <Slider label="Requests arriving" value={preset.rate} min={0.5} max={12} step={0.5} format={(v) => `${v} req/s`} onChange={(v) => set("rate", v)} />
          <Slider label="Slots (requests at once)" value={preset.workers} min={1} max={8} onChange={(v) => set("workers", v)} />
          <Slider label="Work per request" value={preset.processMs} min={100} max={2000} step={50} format={(v) => `${v} ms`} onChange={(v) => set("processMs", v)} />
        </>
      }
      metrics={
        <div className="space-y-2">
          <Sparkline label="Throughput (finished per second)" values={sim.history.map((h) => h.throughput)} format={(v) => `${v.toFixed(1)}/s`} reference={cap} referenceLabel="capacity" />
          <Sparkline label="p95 latency" values={sim.history.map((h) => h.p95 / 1000)} format={(v) => `${v.toFixed(1)} s`} />
          <div className="grid grid-cols-2 gap-2">
            <Metric label="p50 latency" value={secs(st.p50)} />
            <Metric label="p95 latency" value={secs(st.p95)} tone={st.p95 > 3000 ? "bad" : st.p95 > 1800 ? "warn" : "good"} />
            <Metric label="Waiting in queue" value={String(st.waiting)} tone={st.waiting > 4 ? "warn" : undefined} />
            <Metric label="Failed (timed out)" value={String(sim.totalFailed)} tone={sim.totalFailed ? "bad" : undefined} />
          </div>
        </div>
      }
    />
  );
}
