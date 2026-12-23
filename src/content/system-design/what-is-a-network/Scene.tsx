"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Slider, Toggle } from "@/components/scene/Controls";
import { dist, flightAt, pathLength, seeded, type Flight, type Pt } from "@/components/scene/path";
import { Flights, Laptop, Router } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Port = 80 | 5432 | 22;
type Params = { size: number; loss: number; port: Port; cut: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "Every machine has an address",
    caption: (
      <>
        Your laptop wants to talk to a server. Each machine on a network has an <b>IP address</b>, like a street address:
        yours is <code>192.168.1.5</code>, the server is <code>93.184.215.14</code>. Every message carries both.
      </>
    ),
    preset: { size: 1, loss: 0, port: 80, cut: false },
  },
  {
    title: "Big messages become packets",
    caption: (
      <>
        Networks don&apos;t send a message in one piece. It&apos;s chopped into small, numbered <b>packets</b>. Each one
        travels on its own and the server puts them back together.
      </>
    ),
    preset: { size: 6, loss: 0, port: 80, cut: false },
  },
  {
    title: "Routers pass packets hop by hop",
    caption: (
      <>
        No single cable reaches the server. <b>Routers</b> each look at the destination IP and pass the packet one hop
        closer. Packets can take <b>different routes</b>, so they may arrive out of order, which is why they&apos;re
        numbered.
      </>
    ),
    preset: { size: 6, loss: 0, port: 80, cut: false },
  },
  {
    title: "Packets get lost",
    caption: (
      <>
        Networks aren&apos;t perfect: a busy router can <b className="text-bad">drop</b> a packet. The sender notices the
        server never confirmed it and <b>sends it again</b>. The message still arrives complete, just later.
      </>
    ),
    preset: { size: 6, loss: 25, port: 80, cut: false },
  },
  {
    title: "A broken link",
    caption: (
      <>
        The link between Router A and Router C is <b className="text-bad">cut</b>. Routers notice and send everything the
        other way. The internet was designed to <b>route around damage</b>.
      </>
    ),
    preset: { size: 6, loss: 0, port: 80, cut: true },
  },
  {
    title: "Ports pick the program",
    caption: (
      <>
        The IP address gets the packets to the right <b>machine</b>. The <b>port</b> gets them to the right{" "}
        <b>program</b> on it. Here they go to port <code>5432</code>, where the database listens, instead of the web
        server on <code>80</code>.
      </>
    ),
    preset: { size: 4, loss: 0, port: 5432, cut: false },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Use the settings below. Turn the loss up high: does the message still arrive? How much longer does it take? Cut the
        link and add loss together.
      </>
    ),
    preset: { size: 5, loss: 15, port: 80, cut: false },
  },
];

const W = 800;
const H = 440;
const LAPTOP = { x: 70, y: 230 };
const HOME = { x: 195, y: 230 };
const A = { x: 360, y: 110 };
const B = { x: 360, y: 350 };
const C = { x: 520, y: 230 };
const BOX = { x: 610, y: 88, w: 176, h: 304 };
const PORTS: { port: Port; name: string; y: number }[] = [
  { port: 80, name: "web server", y: 202 },
  { port: 5432, name: "database", y: 272 },
  { port: 22, name: "ssh", y: 342 },
];

const SPEED = 0.26; // px per ms
const SEND_EVERY = 420;
const RESEND_AFTER = 900;
const SLOW_B = 1.45; // router B is a little congested

type Run = { total: number; flights: Flight[]; arrivals: { n: number; at: number }[] };

function buildRun(p: Params, seed: number): Run {
  const rand = seeded(seed);
  const door = { x: BOX.x + 6, y: PORTS.find((d) => d.port === p.port)!.y };
  const viaA: Pt[] = [{ x: LAPTOP.x + 42, y: LAPTOP.y }, HOME, A, C, door];
  const viaB: Pt[] = [{ x: LAPTOP.x + 42, y: LAPTOP.y }, HOME, B, C, door];
  const flights: Flight[] = [];
  const arrivals: { n: number; at: number }[] = [];

  for (let n = 1; n <= p.size; n++) {
    let start = (n - 1) * SEND_EVERY;
    for (let attempt = 0; attempt < 4; attempt++) {
      const useB = p.cut || rand() < 0.4;
      const path = useB ? viaB : viaA;
      const fullDur = (pathLength(path) / SPEED) * (useB ? SLOW_B : 1);
      // with any loss at all, packet #2 always loses its first try, so the story step reliably shows a resend
      const forced = p.loss > 0 && n === 2 && attempt === 0;
      const lost = attempt < 3 && (rand() * 100 < p.loss || forced);
      const lostAt = lost ? 0.3 + rand() * 0.45 : undefined;
      const dur = lostAt ? fullDur * lostAt : fullDur;
      flights.push({
        id: `${n}-${attempt}`,
        start,
        dur,
        path,
        label: attempt ? `#${n} again` : `#${n}`,
        color: attempt ? "#5b3fc4" : "#2f6fea",
        lostAt,
        linear: true,
      });
      if (!lost) {
        arrivals.push({ n, at: start + dur });
        break;
      }
      start += dur + RESEND_AFTER;
    }
  }
  const total = Math.max(...arrivals.map((a) => a.at)) + 900;
  return { total, flights, arrivals };
}

export default function WhatIsANetworkScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback((seed: number) => buildRun(params, seed), [params]);
  const { run, t, restart } = useLoopRun(build);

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

  const flying = run.flights.map((f) => flightAt(f, t)).filter((x) => x !== null);
  const near = (r: Pt) => flying.some((f) => dist(f.pos, r) < 30);
  const arrived = new Set(run.arrivals.filter((a) => a.at <= t).map((a) => a.n));
  const complete = arrived.size === params.size;
  const sent = run.flights.filter((f) => f.start <= t).length;
  const lost = run.flights.filter((f) => f.lostAt !== undefined && f.start + f.dur <= t).length;
  const resent = run.flights.filter((f) => f.id.split("-")[1] !== "0" && f.start <= t).length;
  const elapsed = Math.min(t, run.total - 900);

  const link = (a: Pt, b: Pt, cut = false) => (
    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={cut ? "#d64545" : "#d9d2c5"} strokeWidth={cut ? 3 : 5} strokeDasharray={cut ? "6 8" : undefined} strokeLinecap="round" />
  );
  const doorY = PORTS.find((d) => d.port === params.port)!.y;

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Packets travelling from a laptop through routers to a server">
          {/* "the internet" area */}
          <rect x={290} y={48} width={290} height={372} rx={40} fill="#f1ece3" opacity={0.6} />
          <text x={435} y={410} textAnchor="middle" fontSize={12} fontWeight={700} fill="#9a948a">
            the internet
          </text>

          {/* links */}
          {link({ x: LAPTOP.x + 42, y: LAPTOP.y }, HOME)}
          {link(HOME, A)}
          {link(HOME, B)}
          {link(A, C, params.cut)}
          {link(B, C)}
          <line x1={C.x} y1={C.y} x2={BOX.x} y2={doorY} stroke="#d9d2c5" strokeWidth={5} strokeLinecap="round" />
          {params.cut && (
            <text x={(A.x + C.x) / 2 + 12} y={(A.y + C.y) / 2 - 8} fontSize={20} fill="#d64545">
              ✂
            </text>
          )}

          <Laptop x={LAPTOP.x} y={LAPTOP.y} label="Your laptop" status={complete ? { text: "sent ✓", tone: "ok" } : undefined} />
          <text x={LAPTOP.x} y={LAPTOP.y + 60} textAnchor="middle" fontSize={11} fontFamily="var(--font-geist-mono)" fill="#2f6fea" fontWeight={700}>
            192.168.1.5
          </text>
          <Router x={HOME.x} y={HOME.y} label="Home router" sub="192.168.1.1" busy={near(HOME)} />
          <Router x={A.x} y={A.y} label="Router A" busy={near(A)} />
          <Router x={B.x} y={B.y} label="Router B" sub="busy" busy={near(B)} />
          <Router x={C.x} y={C.y} label="Router C" busy={near(C)} />

          {/* server machine with port doors */}
          <g>
            <rect x={BOX.x} y={BOX.y} width={BOX.w} height={BOX.h} rx={20} fill="#dfe9ff" stroke="#2f6fea" strokeWidth={3} />
            <text x={BOX.x + BOX.w / 2} y={BOX.y + 24} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
              Server machine
            </text>
            <text x={BOX.x + BOX.w / 2} y={BOX.y + 42} textAnchor="middle" fontSize={11.5} fontFamily="var(--font-geist-mono)" fontWeight={700} fill="#2f6fea">
              93.184.215.14
            </text>
            {/* reassembly tray */}
            <g transform={`translate(${BOX.x + 14} ${BOX.y + 54})`}>
              {Array.from({ length: params.size }).map((_, i) => {
                const w = Math.min(22, (BOX.w - 28) / params.size - 3);
                const got = arrived.has(i + 1);
                return (
                  <g key={i} transform={`translate(${i * (w + 3)} 0)`}>
                    <rect width={w} height={20} rx={4} fill={got ? "#2f6fea" : "#fff"} stroke="#2f6fea" strokeWidth={1.5} strokeDasharray={got ? undefined : "3 3"} />
                    <text x={w / 2} y={14} textAnchor="middle" fontSize={10} fontWeight={800} fill={got ? "#fff" : "#9fb4e0"}>
                      {i + 1}
                    </text>
                  </g>
                );
              })}
            </g>
            {PORTS.map((d) => {
              const on = d.port === params.port;
              const lit = on && complete;
              return (
                <g key={d.port} transform={`translate(${BOX.x + 12} ${d.y - 22})`}>
                  <rect width={BOX.w - 24} height={44} rx={10} fill={lit ? "#e3f6ec" : "#fff"} stroke={on ? (lit ? "#1f9d63" : "#2f6fea") : "#c9d6f2"} strokeWidth={on ? 2.5 : 1.5} />
                  <rect x={8} y={8} width={20} height={28} rx={3} fill={on ? "#2f6fea" : "#c9d6f2"} />
                  <circle cx={24} cy={23} r={2} fill="#fff" />
                  <text x={36} y={19} fontSize={12} fontWeight={800} fontFamily="var(--font-geist-mono)" fill="#1f2430">
                    :{d.port}
                  </text>
                  <text x={36} y={34} fontSize={11} fill="#5b6272">
                    {lit ? `${d.name} got it ✓` : d.name}
                  </text>
                </g>
              );
            })}
          </g>

          <Flights flights={run.flights} t={t} />

          {complete && (
            <text x={BOX.x + BOX.w / 2} y={BOX.y + BOX.h + 26} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f9d63">
              ✓ message reassembled
            </text>
          )}
          <text x={20} y={30} fontSize={12} fill="#5b6272" fontFamily="var(--font-geist-mono)">
            to 93.184.215.14 : {params.port}
          </text>
        </svg>
      }
      settings={
        <>
          <Slider label="Message size" value={params.size} min={1} max={8} format={(v) => `${v} packet${v > 1 ? "s" : ""}`} onChange={(v) => set("size", v)} />
          <Slider label="Packet loss" value={params.loss} min={0} max={60} step={5} format={(v) => `${v}%`} onChange={(v) => set("loss", v)} />
          <Choice
            label="Destination port"
            value={params.port}
            options={PORTS.map((d) => ({ value: d.port, label: `${d.port} ${d.name}` }))}
            onChange={(v) => set("port", v)}
          />
          <Toggle label="Cut the link A → C" checked={params.cut} onChange={(v) => set("cut", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Packets sent" value={String(sent)} />
          <Metric label="Lost on the way" value={String(lost)} tone={lost ? "bad" : undefined} />
          <Metric label="Sent again" value={String(resent)} tone={resent ? "warn" : undefined} />
          <Metric
            label={complete ? "Delivered in" : "Delivered"}
            value={complete ? `${(elapsed / 1000).toFixed(1)}s` : `${arrived.size}/${params.size}`}
            tone={complete ? "good" : undefined}
          />
        </div>
      }
    />
  );
}
