"use client";

import { useEffect, useRef, useState } from "react";
import { Metric, Slider, Toggle } from "@/components/scene/Controls";
import { Laptop, Packet, ServerBot, type Mood } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { avg, initialSim, MAX_CLIENTS, tick, type SimParams, type SimState } from "@/components/scene/serverSim";

type Preset = Pick<SimParams, "clients" | "workers" | "processMs" | "powerOn">;

const STEPS: (StoryStep & { preset: Preset; showBeats?: boolean })[] = [
  {
    title: "Meet the server",
    caption: (
      <>
        On the right is a <b>server</b>: a computer running a program that <b>waits for requests</b>. On the left, a
        <b> client</b> (a laptop) asks it for something. Watch them talk.
      </>
    ),
    preset: { clients: 1, workers: 2, processMs: 700, powerOn: true },
  },
  {
    title: "Request → process → response",
    caption: (
      <>
        Every conversation has three beats: ① the <b className="text-knowledge">request</b> travels to the server, ② the
        server <b>processes</b> it (a slot lights up), ③ the <b className="text-good">response</b> travels back. The total
        round trip is the <b>latency</b> shown above the laptop.
      </>
    ),
    preset: { clients: 1, workers: 2, processMs: 1400, powerOn: true },
    showBeats: true,
  },
  {
    title: "Many clients, one server",
    caption: (
      <>
        Real servers have many clients. This one can work on <b>2 requests at once</b>. When more arrive, the extra ones
        <b> wait in a queue</b> in front of it.
      </>
    ),
    preset: { clients: 6, workers: 2, processMs: 900, powerOn: true },
  },
  {
    title: "A slow server makes everyone wait",
    caption: (
      <>
        Now each request takes <b>much longer to process</b>. The queue grows and <b>everyone&apos;s latency climbs</b>,
        even clients whose own request is simple. The server is stressed.
      </>
    ),
    preset: { clients: 6, workers: 2, processMs: 2600, powerOn: true },
  },
  {
    title: "When the server is down",
    caption: (
      <>
        The server is <b>powered off</b>. Nobody is listening, so every request <b className="text-bad">fails</b>, and
        work that was in progress is lost. One server is a <b>single point of failure</b>.
      </>
    ),
    preset: { clients: 4, workers: 2, processMs: 900, powerOn: false },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Use the settings below. Can you find a setup where the queue never grows? What happens to latency when you add
        clients but keep one slot?
      </>
    ),
    preset: { clients: 3, workers: 2, processMs: 900, powerOn: true },
  },
];

const W = 800;
const H = 440;
const SERVER = { x: 640, y: 210 };
const ENTRY = { x: 560, y: 220 };

function clientPos(i: number, count: number) {
  const top = 70;
  const bottom = 370;
  const y = count === 1 ? 220 : top + ((bottom - top) * i) / (count - 1);
  return { x: 100, y };
}

export default function WhatIsAServerScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<SimParams>({ ...STEPS[0].preset, travelMs: 1100, thinkMs: 700 });
  const [sim, setSim] = useState<SimState>(initialSim);
  const paramsRef = useRef(params);
  paramsRef.current = params;

  // animation loop
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = now - last;
      last = now;
      setSim((s) => tick(s, paramsRef.current, dt));
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, i));
    setStep(next);
    setParams((p) => ({ ...p, ...STEPS[next].preset }));
    setSim(initialSim());
  };

  const set = <K extends keyof SimParams>(k: K, v: SimParams[K]) => setParams((p) => ({ ...p, [k]: v }));

  const queueLen = sim.queue.length;
  const mood: Mood = !params.powerOn ? "off" : queueLen >= 3 ? "stressed" : sim.working.length ? "busy" : "happy";
  const avgLatency = avg(sim.latencies);
  const showBeats = STEPS[step].showBeats;

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Clients sending requests to a server">
          {/* faint wires */}
          {Array.from({ length: params.clients }).map((_, i) => {
            const c = clientPos(i, params.clients);
            return (
              <line key={i} x1={c.x + 40} y1={c.y} x2={ENTRY.x} y2={ENTRY.y} stroke="#e7e1d7" strokeWidth={2} strokeDasharray="4 6" />
            );
          })}

          {/* beats labels */}
          {showBeats && (
            <g fontSize={13} fontWeight={700}>
              <text x={300} y={190} fill="#2f6fea">① request →</text>
              <text x={SERVER.x} y={52} textAnchor="middle" fill="#c2389a">② process</text>
              <text x={300} y={262} fill="#1f9d63">← ③ response</text>
            </g>
          )}

          {/* queue in front of the server */}
          {sim.queue.slice(0, 7).map((q, i) => (
            <g key={`${q.client}-${q.sentAt}`} transform={`translate(${ENTRY.x - 26 - i * 26} ${ENTRY.y + 70})`}>
              <rect x={-11} y={-9} width={22} height={18} rx={5} fill="#2f6fea" opacity={0.85} />
            </g>
          ))}
          {queueLen > 0 && (
            <text x={ENTRY.x - 26} y={ENTRY.y + 102} textAnchor="end" fontSize={12} fontWeight={700} fill={queueLen >= 3 ? "#c77700" : "#5b6272"}>
              queue: {queueLen} waiting{queueLen > 7 ? ` (+${queueLen - 7})` : ""}
            </text>
          )}

          <ServerBot x={SERVER.x} y={SERVER.y} mood={mood} busySlots={sim.working.length} totalSlots={params.workers} />

          {Array.from({ length: params.clients }).map((_, i) => {
            const pos = clientPos(i, params.clients);
            const c = sim.clients[i];
            const recent = c.last && sim.t - c.last.at < 1600 ? c.last : undefined;
            const status = recent
              ? recent.ok
                ? { text: `${(recent.latency / 1000).toFixed(1)}s`, tone: "ok" as const }
                : { text: "failed", tone: "fail" as const }
              : c.waiting
                ? { text: "waiting…", tone: "wait" as const }
                : undefined;
            return <Laptop key={i} x={pos.x} y={pos.y} label={`Client ${i + 1}`} status={status} />;
          })}

          {sim.packets.map((pk) => {
            const c = clientPos(pk.client, params.clients);
            const from = pk.kind === "request" ? { x: c.x + 40, y: c.y } : ENTRY;
            const to = pk.kind === "request" ? ENTRY : { x: c.x + 40, y: c.y };
            const k = Math.min(1, (sim.t - pk.start) / pk.dur);
            const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; // ease in-out
            return (
              <Packet
                key={pk.id}
                x={from.x + (to.x - from.x) * e}
                y={from.y + (to.y - from.y) * e}
                kind={pk.kind}
                text={pk.kind === "request" ? "GET" : pk.kind === "response" ? "200" : "✕"}
              />
            );
          })}
        </svg>
      }
      settings={
        <>
          <Slider label="Clients" value={params.clients} min={1} max={MAX_CLIENTS} onChange={(v) => set("clients", v)} />
          <Slider label="Requests the server handles at once" value={params.workers} min={1} max={4} onChange={(v) => set("workers", v)} />
          <Slider
            label="Processing time per request"
            value={params.processMs}
            min={200}
            max={3000}
            step={100}
            format={(v) => `${(v / 1000).toFixed(1)}s`}
            onChange={(v) => set("processMs", v)}
          />
          <Toggle label="Server power" checked={params.powerOn} onChange={(v) => set("powerOn", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Average latency" value={avgLatency ? `${(avgLatency / 1000).toFixed(1)}s` : "–"} tone={avgLatency > 4000 ? "bad" : avgLatency > 2800 ? "warn" : "good"} />
          <Metric label="In the queue" value={String(queueLen)} tone={queueLen >= 3 ? "warn" : undefined} />
          <Metric label="Answered" value={String(sim.served)} tone="good" />
          <Metric label="Failed" value={String(sim.failed)} tone={sim.failed ? "bad" : undefined} />
        </div>
      }
    />
  );
}
