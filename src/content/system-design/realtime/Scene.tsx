"use client";

import { useCallback, useState } from "react";
import { Choice, Metric } from "@/components/scene/Controls";
import type { Flight, Pt } from "@/components/scene/path";
import { Flights, Laptop, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Method = "poll" | "long" | "sse" | "ws";
type Params = { method: Method; interval: number; users: number };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "Are we there yet?",
    caption: (
      <>
        Mo sends Ana chat messages. Ana&apos;s app <b>polls</b>: every 2 seconds it asks the server &quot;anything
        new?&quot;. Most answers are <b>&quot;nothing&quot;</b>, and a message can sit on the server for up to 2 seconds
        before Ana asks again.
      </>
    ),
    preset: { method: "poll", interval: 2, users: 1000 },
  },
  {
    title: "Just poll faster?",
    caption: (
      <>
        Poll every <b>0.5 s</b> and the delay drops, but Ana now sends <b>4× the requests</b>, nearly all empty. With{" "}
        <b>100,000 users</b> online, that&apos;s 200,000 requests a second for mostly nothing (see the server load).
      </>
    ),
    preset: { method: "poll", interval: 0.5, users: 100000 },
  },
  {
    title: "Long polling",
    caption: (
      <>
        Ana asks once and the server <b>holds the request open</b> until there&apos;s news. The moment Mo&apos;s message
        arrives, the server answers, and Ana immediately asks again. Near-instant, over plain HTTP.
      </>
    ),
    preset: { method: "long", interval: 2, users: 1000 },
  },
  {
    title: "Server-sent events",
    caption: (
      <>
        Ana opens <b>one long-lived connection</b> (the thick line) and the server <b>pushes</b> each message down it as
        it arrives. No asking, no empty answers, almost no delay. It&apos;s one-way: server to Ana.
      </>
    ),
    preset: { method: "sse", interval: 2, users: 1000 },
  },
  {
    title: "WebSockets: both ways",
    caption: (
      <>
        A <b>WebSocket</b> is a two-way channel. The server pushes Mo&apos;s messages, and Ana&apos;s app sends{" "}
        <b>&quot;Ana is typing…&quot;</b> back up the same connection, with no new request needed. Ideal for chat and
        games.
      </>
    ),
    preset: { method: "ws", interval: 2, users: 1000 },
  },
  {
    title: "The cost of staying connected",
    caption: (
      <>
        Push isn&apos;t free: with 100,000 users online, the servers hold <b>100,000 open connections</b>. Mostly idle
        and cheap each, but you need servers built for it, and a way to pass messages between servers when Mo and Ana are
        connected to different ones.
      </>
    ),
    preset: { method: "sse", interval: 2, users: 100000 },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Compare the four methods: requests sent, empty answers, delay, and server load at 1,000 and 100,000 users. Which
        would you pick for a live score? For chat? For a daily report?
      </>
    ),
    preset: { method: "poll", interval: 5, users: 1000 },
  },
];

const W = 800;
const H = 420;
const ANA: Pt = { x: 96, y: 210 };
const SERVER: Pt = { x: 400, y: 210 };
const MO: Pt = { x: 704, y: 210 };
const RUN_S = 12;
const SCALE = 850; // animation ms per simulated second
const HOP = 0.45; // seconds a message takes to cross (slowed for watching)
const SENDS = [1.7, 6.3, 7.1, 10.2];
const TEXTS = ["hey!", "on my way", "5 min", "here 👋"];
const LONG_TIMEOUT = 5;

type Delivered = { at: number; delay: number; text: string };
type Run = { total: number; flights: Flight[]; requests: number; empty: number; delivered: Delivered[] };

function buildRun(p: Params): Run {
  const flights: Flight[] = [];
  let k = 0;
  const ms = (s: number) => s * SCALE;
  const fly = (start: number, dur: number, path: Pt[], label: string, color: string) => flights.push({ id: String(k++), start: ms(start), dur: ms(dur), path, label, color });
  const toServer = (dy = -10): Pt[] => [{ x: ANA.x + 44, y: ANA.y + dy }, { x: SERVER.x - 56, y: SERVER.y + dy }];
  const toAna = (dy = 10): Pt[] => [{ x: SERVER.x - 56, y: SERVER.y + dy }, { x: ANA.x + 44, y: ANA.y + dy }];
  let requests = 0;
  let empty = 0;
  const delivered: Delivered[] = [];

  // Mo's messages reach the server
  SENDS.forEach((s, i) => fly(s, HOP, [{ x: MO.x - 44, y: MO.y - 10 }, { x: SERVER.x + 56, y: SERVER.y - 10 }], TEXTS[i], "#c2389a"));
  const atServer = SENDS.map((s) => s + HOP);
  let pendingIdx = 0; // messages Ana hasn't received yet

  if (p.method === "poll") {
    for (let t = 0.3; t < RUN_S - 1; t += p.interval) {
      requests++;
      fly(t, HOP, toServer(), "anything new?", PACKET_COLORS.request);
      const arrive = t + HOP;
      const fresh: number[] = [];
      while (pendingIdx < atServer.length && atServer[pendingIdx] <= arrive) fresh.push(pendingIdx++);
      if (fresh.length) {
        fly(arrive + 0.05, HOP, toAna(), fresh.map((i) => TEXTS[i]).join(", "), PACKET_COLORS.response);
        fresh.forEach((i) => delivered.push({ at: arrive + 0.05 + HOP, delay: arrive + 0.05 + HOP - SENDS[i], text: TEXTS[i] }));
      } else {
        empty++;
        fly(arrive + 0.05, HOP, toAna(), "nothing", "#8a8f9c");
      }
    }
  } else if (p.method === "long") {
    let t = 0.3;
    while (t < RUN_S - 1) {
      requests++;
      fly(t, HOP, toServer(), "anything new? (I'll wait)", PACKET_COLORS.request);
      const open = t + HOP;
      const next = atServer.find((a, i) => i >= pendingIdx && a >= open - 0.001) ?? Infinity;
      const ready = pendingIdx < atServer.length && atServer[pendingIdx] <= open ? open : next;
      const answerAt = Math.min(ready, open + LONG_TIMEOUT);
      if (answerAt === ready && ready !== Infinity) {
        const fresh: number[] = [];
        while (pendingIdx < atServer.length && atServer[pendingIdx] <= answerAt + 0.001) fresh.push(pendingIdx++);
        fly(answerAt + 0.05, HOP, toAna(), fresh.map((i) => TEXTS[i]).join(", "), PACKET_COLORS.response);
        fresh.forEach((i) => delivered.push({ at: answerAt + 0.05 + HOP, delay: answerAt + 0.05 + HOP - SENDS[i], text: TEXTS[i] }));
      } else {
        empty++;
        fly(answerAt + 0.05, HOP, toAna(), "nothing yet, ask again", "#8a8f9c");
      }
      t = answerAt + 0.05 + HOP + 0.05;
    }
  } else {
    requests = 1;
    fly(0.2, HOP, toServer(), p.method === "ws" ? "upgrade: websocket" : "GET /events", PACKET_COLORS.request);
    atServer.forEach((a, i) => {
      fly(a + 0.03, HOP, toAna(0), `push: ${TEXTS[i]}`, PACKET_COLORS.response);
      delivered.push({ at: a + 0.03 + HOP, delay: a + 0.03 + HOP - SENDS[i], text: TEXTS[i] });
    });
    if (p.method === "ws") {
      fly(5.2, HOP, toServer(0), "Ana is typing…", "#c77700");
      fly(5.2 + HOP + 0.05, HOP, [{ x: SERVER.x + 56, y: SERVER.y + 10 }, { x: MO.x - 44, y: MO.y + 10 }], "Ana is typing…", "#c77700");
    }
  }
  return { total: ms(RUN_S), flights, requests, empty, delivered };
}

const fmt = (n: number) => (n >= 1000 ? `${Math.round(n / 1000).toLocaleString("en-US")}k` : String(Math.round(n)));

export default function RealtimeScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 900);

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
  const got = run.delivered.filter((d) => d.at <= now);
  const avgDelay = run.delivered.length ? run.delivered.reduce((a, d) => a + d.delay, 0) / run.delivered.length - 2 * HOP : 0; // waiting time only (travel is slowed down for watching)
  const push = params.method === "sse" || params.method === "ws";
  const reqPerSec = params.method === "poll" ? params.users / params.interval : params.method === "long" ? params.users / LONG_TIMEOUT : 0;
  const open = push || params.method === "long" ? params.users : 0;
  const lastMsgs = got.slice(-3);

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Chat messages reaching Ana by polling, long polling, server-sent events or WebSockets">
          {push && now > 0.2 + HOP ? (
            <g>
              <line x1={ANA.x + 44} y1={ANA.y} x2={SERVER.x - 56} y2={SERVER.y} stroke={params.method === "ws" ? "#c77700" : "#1f9d63"} strokeWidth={10} opacity={0.18} strokeLinecap="round" />
              <text x={(ANA.x + SERVER.x) / 2} y={ANA.y + 40} textAnchor="middle" fontSize={11.5} fontWeight={800} fill={params.method === "ws" ? "#9a5b00" : "#17784b"}>
                {params.method === "ws" ? "one open two-way connection" : "one open connection (server → Ana)"}
              </text>
            </g>
          ) : (
            <line x1={ANA.x + 44} y1={ANA.y} x2={SERVER.x - 56} y2={SERVER.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
          )}
          <line x1={SERVER.x + 56} y1={SERVER.y} x2={MO.x - 44} y2={MO.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />

          <Laptop x={ANA.x} y={ANA.y} label="Ana's app" />
          <Laptop x={MO.x} y={MO.y} label="Mo's app" />

          {/* Ana's chat window */}
          <g transform={`translate(${ANA.x - 70} 60)`}>
            <rect width={170} height={86} rx={12} fill="#fff" stroke="#d9d1c3" strokeWidth={2} />
            <text x={10} y={18} fontSize={10.5} fontWeight={800} fill="#8a8f9c" letterSpacing={0.5}>
              ANA SEES
            </text>
            {lastMsgs.length === 0 && (
              <text x={10} y={44} fontSize={11.5} fill="#8a8f9c">
                (no messages yet)
              </text>
            )}
            {lastMsgs.map((m, i) => (
              <g key={m.text} transform={`translate(10 ${28 + i * 19})`}>
                <rect width={150} height={16} rx={8} fill="#fbe8f3" />
                <text x={8} y={12} fontSize={11} fill="#1f2430">
                  Mo: {m.text}
                </text>
              </g>
            ))}
          </g>

          <g transform={`translate(${SERVER.x} ${SERVER.y})`}>
            <rect x={-56} y={-46} width={112} height={92} rx={16} fill="#f3f6ff" stroke="#2f6fea" strokeWidth={2.5} />
            <text x={0} y={-16} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f2430">
              Chat server
            </text>
            <text x={0} y={4} textAnchor="middle" fontSize={10.5} fill="#5b6272">
              {params.method === "poll" ? `answers polls` : params.method === "long" ? "holds requests" : params.method === "sse" ? "pushes events" : "two-way socket"}
            </text>
          </g>

          {/* load at scale */}
          <g transform={`translate(${SERVER.x - 130} ${H - 74})`}>
            <rect width={260} height={56} rx={12} fill="#fffdf8" stroke="#d9d1c3" strokeWidth={2} />
            <text x={12} y={20} fontSize={10.5} fontWeight={800} fill="#8a8f9c" letterSpacing={0.5}>
              WITH {fmt(params.users).toUpperCase()} USERS ONLINE
            </text>
            <text x={12} y={42} fontSize={12} fontWeight={800} fill="#1f2430" fontFamily="var(--font-geist-mono)">
              {fmt(reqPerSec)} req/s · {fmt(open)} open conns
            </text>
          </g>

          <Flights flights={run.flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Choice
            label="How Ana's app gets new messages"
            value={params.method}
            options={[
              { value: "poll", label: "Polling" },
              { value: "long", label: "Long polling" },
              { value: "sse", label: "Server-sent events" },
              { value: "ws", label: "WebSocket" },
            ]}
            onChange={(v) => set("method", v)}
          />
          <Choice
            label="Poll every"
            value={params.interval}
            options={[
              { value: 0.5, label: "0.5 s" },
              { value: 2, label: "2 s" },
              { value: 5, label: "5 s" },
            ]}
            onChange={(v) => set("interval", v)}
          />
          <Choice
            label="Users online"
            value={params.users}
            options={[
              { value: 1000, label: "1,000" },
              { value: 100000, label: "100,000" },
            ]}
            onChange={(v) => set("users", v)}
          />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Requests Ana sent (12 s)" value={String(run.requests)} tone={run.requests > 6 ? "warn" : "good"} />
          <Metric label="Empty answers" value={String(run.empty)} tone={run.empty > 3 ? "warn" : "good"} />
          <Metric label="Average delay" value={`${Math.max(0, avgDelay).toFixed(1)} s`} tone={avgDelay > 1 ? "bad" : avgDelay > 0.3 ? "warn" : "good"} />
          <Metric label="Server load at scale" value={reqPerSec ? `${fmt(reqPerSec)} req/s` : `${fmt(open)} conns`} tone={reqPerSec > 20000 ? "bad" : undefined} />
        </div>
      }
    />
  );
}
