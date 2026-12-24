"use client";

import { useCallback, useState } from "react";
import { Metric, Toggle } from "@/components/scene/Controls";
import { seeded, type Flight, type Pt } from "@/components/scene/path";
import { Flights, Laptop, Lock, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Params = { gateway: boolean; auth: boolean; limit: boolean; bot: boolean };
type Focus = "routes" | "tls" | undefined;

const STEPS: (StoryStep & { preset: Params; focus?: Focus })[] = [
  {
    title: "Snip without a front door",
    caption: (
      <>
        Snip is now three services: the <b>API</b>, an <b>image service</b> and an <b>admin</b> tool. The app talks to
        each one directly, so each needs its own public address, and each repeats the same chores:{" "}
        <b>HTTPS, login checks, limits</b>. That&apos;s three copies of the same work.
      </>
    ),
    preset: { gateway: false, auth: false, limit: false, bot: false },
  },
  {
    title: "One front door",
    caption: (
      <>
        Put a <b>reverse proxy</b> (here an <b>API gateway</b>) in front. The app only knows one address. The gateway
        reads each request&apos;s path and <b>routes</b> it: <code>/api</code> to the API, <code>/img</code> to images,{" "}
        <code>/admin</code> to admin.
      </>
    ),
    preset: { gateway: true, auth: false, limit: false, bot: false },
    focus: "routes",
  },
  {
    title: "HTTPS ends at the door",
    caption: (
      <>
        The connection from the app is encrypted up to the gateway (🔒). That&apos;s <b>TLS termination</b>: behind the
        gateway, requests travel on Snip&apos;s private network, so the services don&apos;t each need certificates.
      </>
    ),
    preset: { gateway: true, auth: false, limit: false, bot: false },
    focus: "tls",
  },
  {
    title: "Check the login at the door",
    caption: (
      <>
        Some requests arrive with <b>no valid login</b>. With the auth check on, the gateway answers <b>401</b> itself
        (red). The services never even see them, and none of them needs its own login code.
      </>
    ),
    preset: { gateway: true, auth: true, limit: false, bot: false },
  },
  {
    title: "A bot shows up",
    caption: (
      <>
        A scraper bot starts hammering <code>/api/feed</code> about <b>10 times a second</b>. It has a valid login, so the auth
        check lets it through, and the <b>API servers</b> now spend most of their time on the bot.
      </>
    ),
    preset: { gateway: true, auth: true, limit: false, bot: true },
  },
  {
    title: "Rate limit at the door",
    caption: (
      <>
        Turn on <b>rate limiting</b>: each client gets 2 requests per second. The bot&apos;s extra requests get{" "}
        <b>429 Too Many Requests</b> at the gateway. Mo&apos;s app, well under the limit, doesn&apos;t notice anything.
      </>
    ),
    preset: { gateway: true, auth: true, limit: true, bot: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Switch the gateway off with the bot running: who does the extra work now? Which requests still reach the services
        with each check on and off?
      </>
    ),
    preset: { gateway: false, auth: true, limit: true, bot: true },
  },
];

const W = 800;
const H = 420;
const APP: Pt = { x: 84, y: 150 };
const BOT: Pt = { x: 84, y: 318 };
const GW = { x: 330, y: 205, w: 128, h: 196 };
const SVC_X = 650;
const SVC_W = 190;
const SVC_H = 82;
const LEG = 400;
const WORK = 220;
const GATE_WORK = 140;
const RUN_MS = 9000;
const LIMIT_PER_SEC = 2;

type Svc = "api" | "img" | "admin";
const SERVICES: { id: Svc; name: string; prefix: string; y: number }[] = [
  { id: "api", name: "API servers", prefix: "/api", y: 78 },
  { id: "img", name: "Image service", prefix: "/img", y: 205 },
  { id: "admin", name: "Admin tool", prefix: "/admin", y: 332 },
];
const svcY = (s: Svc) => SERVICES.find((x) => x.id === s)!.y;

type Kind = { svc: Svc; label: string; noLogin?: boolean };
const APP_KINDS: { w: number; k: Kind }[] = [
  { w: 34, k: { svc: "api", label: "GET /api/feed" } },
  { w: 28, k: { svc: "img", label: "GET /img/cat.jpg" } },
  { w: 10, k: { svc: "api", label: "POST /api/like" } },
  { w: 12, k: { svc: "admin", label: "GET /admin/stats" } },
  { w: 16, k: { svc: "api", label: "no login", noLogin: true } },
];

type Outcome = "served" | "401" | "429";
type Req = { from: "app" | "bot"; svc: Svc; start: number; end: number; reach: number; outcome: Outcome; served: boolean };
type Run = { total: number; flights: Flight[]; reqs: Req[] };

function pick(r: () => number): Kind {
  let x = r() * APP_KINDS.reduce((a, b) => a + b.w, 0);
  for (const k of APP_KINDS) {
    if ((x -= k.w) < 0) return k.k;
  }
  return APP_KINDS[0].k;
}

function buildRun(p: Params, seed: number): Run {
  const r = seeded(seed);
  const flights: Flight[] = [];
  const reqs: Req[] = [];
  const sends: { from: "app" | "bot"; at: number; k: Kind }[] = [];
  for (let t = 300; t < RUN_MS - 2200; t += 560 + r() * 300) sends.push({ from: "app", at: t, k: pick(r) });
  if (p.bot) for (let t = 1400; t < RUN_MS - 2400; t += 100) sends.push({ from: "bot", at: t, k: { svc: "api", label: "bot: /api/feed" } });
  sends.sort((a, b) => a.at - b.at);

  const allowed: Record<string, number[]> = { app: [], bot: [] };
  sends.forEach((s, i) => {
    const src = s.from === "app" ? APP : BOT;
    const lane = s.from === "app" ? -8 : 8;
    const sy = svcY(s.k.svc);
    const reqColor = s.from === "bot" ? "#1f2430" : PACKET_COLORS.request;
    const label = s.k.label;

    if (!p.gateway) {
      // straight to the service: it does every chore itself
      const there: Pt[] = [{ x: src.x + 44, y: src.y + lane }, { x: SVC_X - SVC_W / 2, y: sy - 8 }];
      const back: Pt[] = [{ x: SVC_X - SVC_W / 2, y: sy + 8 }, { x: src.x + 44, y: src.y + lane + 14 }];
      const reach = s.at + LEG * 1.6;
      const denied = s.k.noLogin;
      const end = reach + WORK + LEG * 1.6;
      flights.push({ id: `q${i}`, start: s.at, dur: LEG * 1.6, path: there, label, color: reqColor });
      flights.push({ id: `a${i}`, start: reach + WORK, dur: LEG * 1.6, path: back, label: denied ? "401" : "200", color: denied ? PACKET_COLORS.fail : PACKET_COLORS.response });
      reqs.push({ from: s.from, svc: s.k.svc, start: s.at, end, reach, outcome: denied ? "401" : "served", served: true });
      return;
    }

    const gIn: Pt = { x: GW.x - GW.w / 2, y: GW.y + lane };
    const gOut: Pt = { x: GW.x + GW.w / 2, y: GW.y + lane };
    const toGate: Pt[] = [{ x: src.x + 44, y: src.y + lane }, gIn];
    const atGate = s.at + LEG;

    let outcome: Outcome = "served";
    if (p.auth && s.k.noLogin) outcome = "401";
    else if (p.limit) {
      const recent = allowed[s.from].filter((x) => x > s.at - 1000);
      if (recent.length >= LIMIT_PER_SEC) outcome = "429";
    }
    if (outcome === "served") allowed[s.from].push(s.at);

    flights.push({ id: `q${i}`, start: s.at, dur: LEG, path: toGate, label, color: reqColor });
    const backFromGate: Pt[] = [{ x: gIn.x, y: gIn.y + 14 }, { x: src.x + 44, y: src.y + lane + 14 }];

    if (outcome !== "served") {
      const t = atGate + GATE_WORK;
      flights.push({ id: `a${i}`, start: t, dur: LEG, path: backFromGate, label: outcome, color: PACKET_COLORS.fail });
      reqs.push({ from: s.from, svc: s.k.svc, start: s.at, end: t + LEG, reach: Infinity, outcome, served: false });
      return;
    }

    const toSvc: Pt[] = [gOut, { x: SVC_X - SVC_W / 2, y: sy - 8 }];
    const fromSvc: Pt[] = [{ x: SVC_X - SVC_W / 2, y: sy + 8 }, { x: gOut.x, y: gOut.y + 14 }];
    const leave = atGate + GATE_WORK;
    const reach = leave + LEG;
    flights.push({ id: `m${i}`, start: leave, dur: LEG, path: toSvc, label, color: reqColor });
    flights.push({ id: `n${i}`, start: reach + WORK, dur: LEG, path: fromSvc, label: "200", color: PACKET_COLORS.response });
    flights.push({ id: `a${i}`, start: reach + WORK + LEG, dur: LEG, path: backFromGate, label: "200", color: PACKET_COLORS.response });
    reqs.push({ from: s.from, svc: s.k.svc, start: s.at, end: reach + WORK + 2 * LEG, reach, outcome, served: true });
  });

  return { total: RUN_MS, flights, reqs };
}

function Chip({ x, y, text, tone }: { x: number; y: number; text: string; tone: "dup" | "door" | "off" }) {
  const w = text.length * 6.4 + 14;
  const fill = tone === "dup" ? "#fff1d6" : tone === "door" ? "#fbe8f3" : "#f1ece3";
  const color = tone === "dup" ? "#9a5b00" : tone === "door" ? "#a12a7f" : "#8a8f9c";
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={0} y={-10} width={w} height={20} rx={10} fill={fill} />
      <text x={w / 2} y={4} textAnchor="middle" fontSize={10.5} fontWeight={800} fill={color}>
        {text}
      </text>
    </g>
  );
}

function ServiceBox({ name, prefix, y, chores, busy, botLoad }: { name: string; prefix: string; y: number; chores: boolean; busy: boolean; botLoad: number }) {
  const stroke = busy ? "#c2389a" : "#2f6fea";
  return (
    <g transform={`translate(${SVC_X} ${y})`}>
      <rect x={-SVC_W / 2} y={-SVC_H / 2} width={SVC_W} height={SVC_H} rx={14} fill="#f3f6ff" stroke={stroke} strokeWidth={2.5} />
      <text x={-SVC_W / 2 + 12} y={-SVC_H / 2 + 20} fontSize={13} fontWeight={800} fill="#1f2430">
        {name}
      </text>
      <text x={SVC_W / 2 - 12} y={-SVC_H / 2 + 20} textAnchor="end" fontSize={11} fill="#5b6272" fontFamily="var(--font-geist-mono)">
        {prefix}
      </text>
      {chores ? (
        <>
          <Chip x={-SVC_W / 2 + 10} y={8} text="HTTPS" tone="dup" />
          <Chip x={-SVC_W / 2 + 66} y={8} text="login" tone="dup" />
          <Chip x={-SVC_W / 2 + 116} y={8} text="limits" tone="dup" />
        </>
      ) : (
        <text x={-SVC_W / 2 + 12} y={12} fontSize={11.5} fontWeight={700} fill="#17784b">
          ✓ just its own job
        </text>
      )}
      {botLoad > 0 && (
        <text x={-SVC_W / 2 + 12} y={32} fontSize={11} fontWeight={800} fill="#d64545">
          bot load: {botLoad} req/s
        </text>
      )}
    </g>
  );
}

export default function ReverseProxyScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback((seed: number) => buildRun(params, seed), [params]);
  const { run, t, restart } = useLoopRun(build, 1200);
  const focus = STEPS[step].focus;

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

  const done = run.reqs.filter((r) => r.end <= t);
  const reached = run.reqs.filter((r) => r.served && r.reach <= t);
  const blocked = done.filter((r) => !r.served).length;
  const botReached = reached.filter((r) => r.from === "bot").length;
  // bot requests the API servers handled in the last 2 seconds
  const botRate = Math.round(run.reqs.filter((r) => r.from === "bot" && r.served && r.reach <= t && r.reach > t - 2000).length / 2);
  const busy = (s: Svc) => run.reqs.some((r) => r.svc === s && r.served && t >= r.reach && t < r.reach + WORK);
  const recentApp = done.filter((r) => r.from === "app").at(-1);

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Requests from Snip's app and a bot going through an API gateway to three services">
          {/* wires */}
          {params.gateway ? (
            <>
              <line x1={APP.x + 44} y1={APP.y} x2={GW.x - GW.w / 2} y2={GW.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
              {params.bot && <line x1={BOT.x + 44} y1={BOT.y} x2={GW.x - GW.w / 2} y2={GW.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />}
              {SERVICES.map((s) => (
                <line key={s.id} x1={GW.x + GW.w / 2} y1={GW.y} x2={SVC_X - SVC_W / 2} y2={s.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
              ))}
              <Lock x={(APP.x + 44 + GW.x - GW.w / 2) / 2} y={(APP.y + GW.y) / 2 - 16} size={focus === "tls" ? 1.2 : 0.9} />
              <text x={(GW.x + SVC_X) / 2 + 6} y={H - 16} textAnchor="middle" fontSize={11.5} fontWeight={focus === "tls" ? 800 : 600} fill={focus === "tls" ? "#1f2430" : "#8a8f9c"}>
                private network: plain HTTP inside
              </text>
              <text x={(APP.x + GW.x) / 2} y={H - 16} textAnchor="middle" fontSize={11.5} fontWeight={focus === "tls" ? 800 : 600} fill={focus === "tls" ? "#1f2430" : "#8a8f9c"}>
                internet: HTTPS
              </text>
            </>
          ) : (
            <>
              {SERVICES.map((s) => (
                <line key={s.id} x1={APP.x + 44} y1={APP.y} x2={SVC_X - SVC_W / 2} y2={s.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
              ))}
              {params.bot && <line x1={BOT.x + 44} y1={BOT.y} x2={SVC_X - SVC_W / 2} y2={svcY("api")} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />}
              <text x={(APP.x + SVC_X) / 2} y={H - 16} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#9a5b00">
                3 public addresses, 3 certificates, 3 login checks
              </text>
            </>
          )}

          <Laptop
            x={APP.x}
            y={APP.y}
            label="Snip app (Mo)"
            status={recentApp && t - recentApp.end < 900 ? { text: recentApp.outcome === "served" ? "200 ✓" : recentApp.outcome, tone: recentApp.outcome === "served" ? "ok" : "fail" } : undefined}
          />
          {params.bot && (
            <g transform={`translate(${BOT.x} ${BOT.y})`}>
              <rect x={-30} y={-24} width={60} height={46} rx={12} fill="#2b303c" />
              <circle cx={-11} cy={-4} r={5} fill="#ff6b6b" />
              <circle cx={11} cy={-4} r={5} fill="#ff6b6b" />
              <rect x={-12} y={8} width={24} height={4} rx={2} fill="#8a8f9c" />
              <path d="M0 -24 v-10" stroke="#2b303c" strokeWidth={3} />
              <circle cx={0} cy={-36} r={4} fill="#ff6b6b" />
              <text x={0} y={40} textAnchor="middle" fontSize={11} fill="#5b6272">
                Scraper bot
              </text>
            </g>
          )}

          {params.gateway && (
            <g transform={`translate(${GW.x} ${GW.y})`}>
              <rect x={-GW.w / 2} y={-GW.h / 2} width={GW.w} height={GW.h} rx={18} fill="#fbe8f3" stroke="#c2389a" strokeWidth={2.5} />
              <text x={0} y={-GW.h / 2 + 22} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
                API gateway
              </text>
              <Chip x={-GW.w / 2 + 12} y={-GW.h / 2 + 46} text="HTTPS" tone="door" />
              <Chip x={-GW.w / 2 + 66} y={-GW.h / 2 + 46} text="routes" tone="door" />
              <Chip x={-GW.w / 2 + 12} y={-GW.h / 2 + 72} text="login" tone={params.auth ? "door" : "off"} />
              <Chip x={-GW.w / 2 + 62} y={-GW.h / 2 + 72} text="limits" tone={params.limit ? "door" : "off"} />
              <g fontSize={10.5} fontFamily="var(--font-geist-mono)" fill={focus === "routes" ? "#1f2430" : "#5b6272"} fontWeight={focus === "routes" ? 800 : 500}>
                <text x={-GW.w / 2 + 12} y={18}>/api   → API</text>
                <text x={-GW.w / 2 + 12} y={36}>/img   → images</text>
                <text x={-GW.w / 2 + 12} y={54}>/admin → admin</text>
              </g>
              <text x={0} y={GW.h / 2 - 12} textAnchor="middle" fontSize={10.5} fill="#a12a7f">
                api.snip.app
              </text>
            </g>
          )}

          {SERVICES.map((s) => (
            <ServiceBox key={s.id} name={s.name} prefix={s.prefix} y={s.y} chores={!params.gateway} busy={busy(s.id)} botLoad={s.id === "api" && params.bot ? botRate : 0} />
          ))}

          <Flights flights={run.flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Toggle label="API gateway in front" checked={params.gateway} onChange={(v) => set("gateway", v)} />
          <Toggle label="Login check at the gateway" checked={params.auth} onChange={(v) => set("auth", v)} />
          <Toggle label="Rate limit at the gateway (2/s per client)" checked={params.limit} onChange={(v) => set("limit", v)} />
          <Toggle label="Scraper bot" checked={params.bot} onChange={(v) => set("bot", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Reached a service" value={String(reached.length)} />
          <Metric label="Stopped at the door" value={params.gateway ? String(blocked) : "–"} tone={blocked ? "good" : undefined} />
          <Metric label="Bot requests served" value={String(botReached)} tone={botReached > 12 ? "bad" : undefined} />
          <Metric label="Copies of HTTPS/login code" value={params.gateway ? "1" : "3"} tone={params.gateway ? "good" : "warn"} />
        </div>
      }
    />
  );
}
