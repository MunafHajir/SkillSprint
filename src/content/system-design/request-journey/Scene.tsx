"use client";

import { useCallback, useState } from "react";
import { Metric, Slider, Toggle } from "@/components/scene/Controls";
import type { Flight, Pt } from "@/components/scene/path";
import { Flights, Laptop, Lock, NameServer, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";
import { Waterfall, type WaterfallPhase } from "@/components/scene/Waterfall";

type Params = { rtt: number; https: boolean; reuse: boolean; processMs: number };
type PhaseKey = "dns" | "connect" | "tls" | "wait" | "download";

const STEPS: (StoryStep & { preset: Params; focus?: PhaseKey })[] = [
  {
    title: "You press Enter",
    caption: (
      <>
        You type <code>https://example.com</code> and press Enter. Before any page appears, a whole conversation happens.
        Watch it once, then we&apos;ll go through each part. The chart below is the same <b>timing waterfall</b> your
        browser&apos;s devtools show.
      </>
    ),
    preset: { rtt: 80, https: true, reuse: false, processMs: 60 },
  },
  {
    title: "1. Find the address (DNS)",
    caption: (
      <>
        Computers talk to IP addresses, not names. So first the browser asks a <b>DNS resolver</b>: &quot;what&apos;s the
        IP of example.com?&quot; The resolver is usually close by, so this is quick (and often cached).
      </>
    ),
    preset: { rtt: 80, https: true, reuse: false, processMs: 60 },
    focus: "dns",
  },
  {
    title: "2. Open a connection (TCP)",
    caption: (
      <>
        Next, a <b>TCP handshake</b>: the laptop says <b>SYN</b> (&quot;can we talk?&quot;), the server answers{" "}
        <b>SYN-ACK</b> (&quot;yes&quot;). That costs <b>one full round trip</b> before any real data moves.
      </>
    ),
    preset: { rtt: 80, https: true, reuse: false, processMs: 60 },
    focus: "connect",
  },
  {
    title: "3. Make it private (TLS)",
    caption: (
      <>
        For <b>https</b>, a <b>TLS handshake</b> follows: they agree on encryption keys and the server proves who it is
        with a certificate. With modern TLS 1.3 that&apos;s <b>one more round trip</b>.
      </>
    ),
    preset: { rtt: 80, https: true, reuse: false, processMs: 60 },
    focus: "tls",
  },
  {
    title: "4. Ask and wait",
    caption: (
      <>
        Only now does the real request go out: <b>GET /</b>. The server <b>processes</b> it, then the first bytes of the{" "}
        <b>200 OK</b> response come back. Devtools calls this &quot;waiting&quot; or <b>time to first byte</b>.
      </>
    ),
    preset: { rtt: 80, https: true, reuse: false, processMs: 60 },
    focus: "wait",
  },
  {
    title: "Far away = slow",
    caption: (
      <>
        The server is now on another continent: <b>250 ms</b> per round trip. The server works just as fast, but{" "}
        <b>every round trip gets longer</b>, so the whole request takes far longer. Distance is a big part of latency.
      </>
    ),
    preset: { rtt: 250, https: true, reuse: false, processMs: 60 },
  },
  {
    title: "Reuse the connection",
    caption: (
      <>
        For the <b>next</b> request to the same server, the browser keeps the connection open (<b>keep-alive</b>). DNS,
        TCP and TLS are <b>skipped</b>: just one round trip plus processing. This is why connection reuse matters so much.
      </>
    ),
    preset: { rtt: 250, https: true, reuse: true, processMs: 60 },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Use the settings below. Which costs more: a slow server (processing time) or a far server (round trip)? How many
        round trips does plain http save?
      </>
    ),
    preset: { rtt: 120, https: true, reuse: false, processMs: 150 },
  },
];

const W = 800;
const H = 400;
const LAPTOP = { x: 90, y: 178 };
const SERVER = { x: 700, y: 170 };
const RESOLVER = { x: 400, y: 62 };
const DNS_MS = 15; // one way to a nearby resolver
const DOWNLOAD_MS = 20;

const OUT: Pt[] = [
  { x: 136, y: 152 },
  { x: 656, y: 152 },
];
const BACK: Pt[] = [
  { x: 656, y: 196 },
  { x: 136, y: 196 },
];

type Seg = { phase: PhaseKey; model: number; anim: number; flight?: { path: Pt[]; label: string; color: string } };
type Run = { total: number; segs: (Seg & { t0: number; m0: number })[]; flights: Flight[]; phases: WaterfallPhase[]; modelTotal: number; roundTrips: number };

const animFor = (oneWayMs: number) => Math.max(450, oneWayMs * 9);

function buildRun(p: Params): Run {
  const half = p.rtt / 2;
  const segs: Seg[] = [];
  const req = PACKET_COLORS.request;
  const res = PACKET_COLORS.response;
  if (!p.reuse) {
    segs.push({ phase: "dns", model: DNS_MS, anim: 650, flight: { path: [{ x: 120, y: 150 }, { x: 362, y: 70 }], label: "example.com?", color: req } });
    segs.push({ phase: "dns", model: DNS_MS, anim: 650, flight: { path: [{ x: 362, y: 84 }, { x: 120, y: 162 }], label: "93.184.215.14", color: res } });
    segs.push({ phase: "connect", model: half, anim: animFor(half), flight: { path: OUT, label: "SYN", color: req } });
    segs.push({ phase: "connect", model: half, anim: animFor(half), flight: { path: BACK, label: "SYN-ACK", color: res } });
    if (p.https) {
      segs.push({ phase: "tls", model: half, anim: animFor(half), flight: { path: OUT, label: "🔑 Hello", color: req } });
      segs.push({ phase: "tls", model: half, anim: animFor(half), flight: { path: BACK, label: "🔑 Hello + certificate", color: res } });
    }
  }
  segs.push({ phase: "wait", model: half, anim: animFor(half), flight: { path: OUT, label: p.reuse ? "GET /" : "ACK + GET /", color: req } });
  segs.push({ phase: "wait", model: p.processMs, anim: Math.max(400, p.processMs * 4) });
  segs.push({ phase: "wait", model: half, anim: animFor(half), flight: { path: BACK, label: "200 OK", color: res } });
  segs.push({ phase: "download", model: DOWNLOAD_MS, anim: 500, flight: { path: BACK, label: "rest of page", color: res } });

  let t0 = 0;
  let m0 = 0;
  const timed = segs.map((s) => {
    const out = { ...s, t0, m0 };
    t0 += s.anim;
    m0 += s.model;
    return out;
  });
  const flights: Flight[] = timed
    .filter((s) => s.flight)
    .map((s, i) => ({ id: String(i), start: s.t0, dur: s.anim, path: s.flight!.path, label: s.flight!.label, color: s.flight!.color }));
  const sum = (k: PhaseKey) => segs.filter((s) => s.phase === k).reduce((a, s) => a + s.model, 0);
  const phases: WaterfallPhase[] = [
    { key: "dns", label: "DNS lookup", ms: sum("dns") },
    { key: "connect", label: "TCP connect", ms: sum("connect") },
    { key: "tls", label: "TLS handshake", ms: sum("tls") },
    { key: "wait", label: "Waiting (TTFB)", ms: sum("wait") },
    { key: "download", label: "Download", ms: sum("download") },
  ];
  const roundTrips = (p.reuse ? 0 : 1 + (p.https ? 1 : 0)) + 1;
  return { total: t0, segs: timed, flights, phases, modelTotal: m0, roundTrips };
}

/** Model time (ms) at animation time t: each segment maps its animation span onto its model span. */
function modelAt(run: Run, t: number) {
  for (const s of run.segs) {
    if (t < s.t0 + s.anim) return s.m0 + (Math.max(0, t - s.t0) / s.anim) * s.model;
  }
  return run.modelTotal;
}

export default function RequestJourneyScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 2600);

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

  const elapsed = modelAt(run, t);
  const current = run.segs.find((s) => t >= s.t0 && t < s.t0 + s.anim);
  const processing = current && !current.flight;
  const done = t >= run.total;
  const lastTls = run.segs.filter((s) => s.phase === "tls").at(-1);
  const encrypted = params.https && (params.reuse || (lastTls !== undefined && t >= lastTls.t0 + lastTls.anim));

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="A web request travelling from a laptop to a server, with a timing chart">
          {/* the long road between them */}
          <line x1={OUT[0].x} y1={174} x2={OUT[1].x} y2={174} stroke="#e7e1d7" strokeWidth={34} strokeLinecap="round" />
          <text x={400} y={232} textAnchor="middle" fontSize={12} fill="#5b6272">
            ⟵ one round trip = <tspan fontWeight={800} fill="#1f2430">{params.rtt} ms</tspan> ⟶
          </text>
          {encrypted && <Lock x={400} y={174} size={0.9} />}
          <line x1={120} y1={150} x2={362} y2={76} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />

          <NameServer x={RESOLVER.x} y={RESOLVER.y} role="DNS" label="resolver" active={current?.phase === "dns"} />
          <Laptop
            x={LAPTOP.x}
            y={LAPTOP.y}
            label="Your browser"
            status={done ? { text: "page ✓", tone: "ok" } : { text: `${Math.round(elapsed)} ms`, tone: "wait" }}
          />
          <NameServer x={SERVER.x} y={SERVER.y} role={processing ? "working…" : "web server"} label="example.com" active={processing} />

          <Flights flights={run.flights} t={t} />

          {/* timing waterfall */}
          <line x1={30} y1={262} x2={770} y2={262} stroke="#e7e1d7" />
          <text x={30} y={286} fontSize={12} fontWeight={800} fill="#1f2430">
            Timing
          </text>
          <Waterfall x={30} y={296} width={740} phases={run.phases} elapsed={elapsed} focus={STEPS[step].focus} />
          <text x={770} y={286} textAnchor="end" fontSize={12} fontWeight={800} fill="#1f2430" fontFamily="var(--font-geist-mono)">
            total {Math.round(elapsed)} / {Math.round(run.modelTotal)} ms
          </text>
        </svg>
      }
      settings={
        <>
          <Slider label="Distance (one round trip)" value={params.rtt} min={20} max={300} step={10} format={(v) => `${v} ms`} onChange={(v) => set("rtt", v)} />
          <Slider label="Server processing time" value={params.processMs} min={10} max={500} step={10} format={(v) => `${v} ms`} onChange={(v) => set("processMs", v)} />
          <Toggle label="HTTPS (TLS)" checked={params.https} onChange={(v) => set("https", v)} />
          <Toggle label="Reuse an open connection" checked={params.reuse} onChange={(v) => set("reuse", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Round trips to the server" value={String(run.roundTrips)} tone={run.roundTrips >= 3 ? "warn" : "good"} />
          <Metric label="Total time" value={`${Math.round(run.modelTotal)} ms`} tone={run.modelTotal > 800 ? "bad" : run.modelTotal > 400 ? "warn" : "good"} />
          <Metric label="Spent travelling" value={`${Math.round(((run.modelTotal - params.processMs) / run.modelTotal) * 100)}%`} />
          <Metric label="Spent processing" value={`${Math.round((params.processMs / run.modelTotal) * 100)}%`} />
        </div>
      }
    />
  );
}
