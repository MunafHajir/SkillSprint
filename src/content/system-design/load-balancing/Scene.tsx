"use client";

import { useRef, useState } from "react";
import { useTicker } from "@/components/scene/useTicker";
import { Choice, Metric, Slider, Toggle } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { Sparkline } from "@/components/scene/Sparkline";
import { ClusterView, CH, CW, type ServerLook } from "@/components/scene/ClusterView";
import { capacity, initialCluster, stats, tick, type ClusterParams, type ClusterState, type Strategy } from "@/components/scene/clusterSim";

type Preset = { rate: number; strategy: Strategy; slow: boolean; crash: boolean; health: boolean };

const STRATEGY_LABEL: Record<Strategy, string> = { "round-robin": "round robin", "least-busy": "least busy", random: "random" };

const STEPS: (StoryStep & { preset: Preset })[] = [
  {
    title: "The front door",
    caption: (
      <>
        Users only know one address: the <b>load balancer</b>. It forwards each request to one of three servers and
        passes the answer back. Each server can finish about 4 req/s, so together they handle 12.
      </>
    ),
    preset: { rate: 8, strategy: "round-robin", slow: false, crash: false, health: true },
  },
  {
    title: "Round robin: take turns",
    caption: (
      <>
        The simplest strategy: server 1, then 2, then 3, then 1 again. Watch the <b>done</b> counters: every server gets
        the same share. With identical servers, that&apos;s perfect.
      </>
    ),
    preset: { rate: 9, strategy: "round-robin", slow: false, crash: false, health: true },
  },
  {
    title: "One server is slow",
    caption: (
      <>
        Server 3 is an old machine: each request takes it <b>3× longer</b>. Round robin doesn&apos;t care and still
        sends it a third of the traffic. Its <b>queue grows</b> while servers 1 and 2 have spare slots, and p95 climbs.
      </>
    ),
    preset: { rate: 7, strategy: "round-robin", slow: true, crash: false, health: true },
  },
  {
    title: "Least busy: ask who's free",
    caption: (
      <>
        Switch the strategy to <b>least busy</b> (often called least connections): each request goes to the server with
        the fewest requests in progress. The slow server automatically gets less and nobody waits in line. (Requests that
        do land on server 3 are still slower: the balancer can&apos;t make an old machine fast.)
      </>
    ),
    preset: { rate: 7, strategy: "least-busy", slow: true, crash: false, health: true },
  },
  {
    title: "A server crashes, no health checks",
    caption: (
      <>
        Server 2 crashes, and this balancer has <b>no health checks</b>. It keeps sending every third request to the
        dead server, so a third of users get an <b>error</b> (red).
      </>
    ),
    preset: { rate: 8, strategy: "round-robin", slow: false, crash: true, health: false },
  },
  {
    title: "Health checks: skip the dead one",
    caption: (
      <>
        Turn <b>health checks</b> on. The balancer asks each server &quot;are you OK?&quot; every few seconds; server 2
        doesn&apos;t answer, so it&apos;s taken <b>out of rotation</b>. The other two absorb the traffic and errors
        stop.
      </>
    ),
    preset: { rate: 8, strategy: "round-robin", slow: false, crash: true, health: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Make server 3 slow and push traffic up. Which strategy keeps p95 lowest? Then crash server 2 too: what&apos;s the
        most traffic the setup survives?
      </>
    ),
    preset: { rate: 8, strategy: "random", slow: false, crash: false, health: true },
  },
];

function toParams(p: Preset): ClusterParams {
  return {
    ratePerSec: p.rate,
    strategy: p.strategy,
    healthChecks: p.health,
    timeoutMs: 6000,
    travelMs: 400,
    servers: [
      { workers: 2, processMs: 500, up: true },
      { workers: 2, processMs: 500, up: !p.crash },
      { workers: 2, processMs: p.slow ? 1500 : 500, up: true },
    ],
  };
}

const secs = (ms: number) => (ms ? `${(ms / 1000).toFixed(1)} s` : "–");

export default function LoadBalancingScene() {
  const [step, setStep] = useState(0);
  const [preset, setPreset] = useState<Preset>(STEPS[0].preset);
  const [sim, setSim] = useState<ClusterState>(() => initialCluster(3));
  const params = toParams(preset);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useTicker((dt) => setSim((s) => tick(s, paramsRef.current, dt)));

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, i));
    setStep(next);
    setPreset(STEPS[next].preset);
    setSim(initialCluster(3));
  };
  const set = <K extends keyof Preset>(k: K, v: Preset[K]) => setPreset((p) => ({ ...p, [k]: v }));

  const st = stats(sim);
  const cap = capacity(params.servers);
  const looks: ServerLook[] = params.servers.map((_, i) => ({
    label: i === 2 && preset.slow ? "Server 3 (slow)" : `Server ${i + 1}`,
  }));

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${CW} ${CH}`} className="block h-auto w-full" role="img" aria-label="A load balancer spreading user requests across three servers">
          <ClusterView
            params={params}
            state={sim}
            looks={looks}
            balancer={`${STRATEGY_LABEL[preset.strategy]}${preset.health ? " + health checks" : ""}`}
          />
        </svg>
      }
      settings={
        <>
          <Choice
            label="Strategy"
            value={preset.strategy}
            options={[
              { value: "round-robin", label: "Round robin" },
              { value: "least-busy", label: "Least busy" },
              { value: "random", label: "Random" },
            ]}
            onChange={(v) => set("strategy", v)}
          />
          <Slider label="Requests arriving" value={preset.rate} min={1} max={16} step={0.5} format={(v) => `${v} req/s`} onChange={(v) => set("rate", v)} />
          <Toggle label="Server 3 is slow (3×)" checked={preset.slow} onChange={(v) => set("slow", v)} />
          <Toggle label="Server 2 crashes" checked={preset.crash} onChange={(v) => set("crash", v)} />
          <Toggle label="Health checks" checked={preset.health} onChange={(v) => set("health", v)} />
        </>
      }
      metrics={
        <div className="space-y-2">
          <Sparkline label="p95 latency" values={sim.history.map((h) => h.p95 / 1000)} format={(v) => `${v.toFixed(1)} s`} />
          <Sparkline label="Errors per second" values={sim.history.map((h) => h.errors)} format={(v) => `${v.toFixed(1)}/s`} />
          <div className="grid grid-cols-2 gap-2">
            <Metric label="Throughput" value={`${st.throughput.toFixed(1)}/s`} />
            <Metric label="Capacity" value={`${cap.toFixed(1)} req/s`} tone={cap < preset.rate ? "bad" : undefined} />
            <Metric label="p95 latency" value={secs(st.p95)} tone={st.p95 > 3000 ? "bad" : st.p95 > 1800 ? "warn" : "good"} />
            <Metric label="Failed" value={String(sim.totalFailed)} tone={sim.totalFailed ? "bad" : undefined} />
          </div>
        </div>
      }
    />
  );
}
