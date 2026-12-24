"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import type { Flight, Pt } from "@/components/scene/path";
import { Flights, Laptop, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Mode = "memory" | "sticky" | "store" | "token";
type Params = { mode: Mode; servers: number; crash: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "Logging in to Snip",
    caption: (
      <>
        Mo logs in to Snip. The server writes a note in its <b>memory</b>: <code>42 → Mo</code>, and gives Mo&apos;s
        browser a <b>cookie</b> with the number 42. Every later request carries the cookie, so the server knows who&apos;s
        asking: <b>&quot;Hi Mo&quot;</b>.
      </>
    ),
    preset: { mode: "memory", servers: 1, crash: false },
  },
  {
    title: "Add two more servers",
    caption: (
      <>
        Snip grew, so it now runs <b>3 servers</b> behind a load balancer taking turns. Mo logs in on server 1… and the
        next request lands on server 2, which has <b>never heard of session 42</b>. Mo looks <b>logged out</b>.
      </>
    ),
    preset: { mode: "memory", servers: 3, crash: false },
  },
  {
    title: "Sticky sessions",
    caption: (
      <>
        The quick fix: the load balancer remembers that Mo belongs to server 1 and <b>always sends Mo there</b>. Mo stays
        logged in. But look at the <b>handled</b> counts: one server does all of Mo&apos;s work.
      </>
    ),
    preset: { mode: "sticky", servers: 3, crash: false },
  },
  {
    title: "…until that server dies",
    caption: (
      <>
        Halfway through, server 1 <b>crashes</b>. Its memory, with every session in it, is gone. The balancer sends Mo to
        server 2, and Mo is <b>logged out again</b>. A deploy that restarts servers does the same thing.
      </>
    ),
    preset: { mode: "sticky", servers: 3, crash: true },
  },
  {
    title: "Move the session out of the server",
    caption: (
      <>
        Now the servers keep <b>nothing</b> between requests. Sessions live in a shared <b>session store</b> (often
        Redis). Whichever server gets a request <b>looks the session up</b>. Server 1 still crashes, and Mo doesn&apos;t
        notice: the servers are now <b>stateless</b>.
      </>
    ),
    preset: { mode: "store", servers: 3, crash: true },
  },
  {
    title: "Or let the browser carry it",
    caption: (
      <>
        Another way: at login the server hands Mo a <b>signed token</b> (&quot;this is Mo&quot; plus a signature only
        Snip&apos;s servers can make). Any server checks the signature, with <b>no lookup at all</b>. The catch: you
        can&apos;t easily cancel a token before it expires.
      </>
    ),
    preset: { mode: "token", servers: 3, crash: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Try each way of keeping the session with 1, 2 and 3 servers, with and without the crash. Which ones keep Mo logged
        in every time? Which one sends the fewest extra requests?
      </>
    ),
    preset: { mode: "memory", servers: 2, crash: false },
  },
];

const W = 800;
const H = 420;
const USER: Pt = { x: 84, y: 200 };
const LB: Pt = { x: 250, y: 200 };
const SERVER_X = 480;
const BOX_W = 176;
const BOX_H = 84;
const STORE: Pt = { x: 706, y: 200 };

const LEG = 420; // one hop
const WORK = 260; // server thinking
const STORE_LEG = 330;
const SPACING = 1750; // between Mo's requests
const REQUESTS = 6;
const CRASH_AT = 300 + 2.55 * SPACING;

const serverY = (i: number, n: number) => (n === 1 ? 200 : n === 2 ? [130, 290][i] : [76, 200, 324][i]);

type Req = { start: number; arrive: number; end: number; target: number | null; ok: boolean; login: boolean };
type Run = {
  total: number;
  flights: Flight[];
  reqs: Req[];
  /** per server: when its copy of the session exists (memory modes) */
  mem: { from: number; until: number }[];
  storeFrom: number;
  tokenFrom: number;
  lookups: number[];
};

function buildRun(p: Params): Run {
  const n = p.servers;
  const useLb = n > 1;
  const mem = Array.from({ length: n }, () => ({ from: Infinity, until: Infinity }));
  const flights: Flight[] = [];
  const reqs: Req[] = [];
  const lookups: number[] = [];
  let rr = 0;
  let pinned: number | null = null;
  let storeFrom = Infinity;
  let tokenFrom = Infinity;

  for (let i = 0; i < REQUESTS; i++) {
    const login = i === 0;
    const start = 300 + i * SPACING;
    const alive = Array.from({ length: n }, (_, k) => k).filter((k) => !(p.crash && k === 0 && start > CRASH_AT));
    const label = login ? "POST /login" : "GET /feed";
    // requests travel a little above the wire, answers a little below it
    const route = (y: number, back: boolean): Pt[] => {
      const lane = back ? 208 : 192;
      const end = { x: SERVER_X - BOX_W / 2, y: y + (back ? 8 : -8) };
      const pts = useLb ? [{ x: 124, y: lane }, { x: LB.x - 36, y: lane }, { x: LB.x + 36, y: lane }, end] : [{ x: 124, y: lane }, end];
      return back ? pts.reverse() : pts;
    };
    const inPath = (y: number) => route(y, false);
    const outPath = (y: number) => route(y, true);
    const legs = useLb ? 2 : 1;

    if (!alive.length) {
      // nobody to answer: the request dies on the way
      flights.push({ id: `r${i}`, start, dur: LEG * legs, path: inPath(200), label, color: PACKET_COLORS.request, lostAt: useLb ? 0.45 : 0.6, linear: true });
      reqs.push({ start, arrive: start + LEG * legs, end: start + LEG * legs, target: null, ok: false, login });
      continue;
    }

    let target: number;
    if (p.mode === "sticky" && pinned !== null && alive.includes(pinned)) target = pinned;
    else target = alive[rr++ % alive.length];
    if (login && p.mode === "sticky") pinned = target;

    const y = serverY(target, n);
    const arrive = start + LEG * legs;
    let t = arrive;
    flights.push({ id: `r${i}`, start, dur: LEG * legs, path: inPath(y), label, color: PACKET_COLORS.request, linear: true });

    let ok: boolean;
    if (p.mode === "store" && !login) {
      // look the session up in the shared store
      const sx = SERVER_X + BOX_W / 2;
      flights.push({ id: `s${i}a`, start: t, dur: STORE_LEG, path: [{ x: sx, y: y - 6 }, { x: STORE.x - 56, y: 192 }], label: "who is 42?", color: "#c2389a" });
      flights.push({ id: `s${i}b`, start: t + STORE_LEG, dur: STORE_LEG, path: [{ x: STORE.x - 56, y: 208 }, { x: sx, y: y + 10 }], label: "Mo", color: "#c2389a" });
      lookups.push(t);
      t += STORE_LEG * 2;
      ok = t >= storeFrom;
    } else if (login) {
      ok = true;
    } else if (p.mode === "token") {
      ok = true;
    } else {
      const m = mem[target];
      ok = arrive >= m.from && arrive < m.until;
    }
    t += WORK;

    if (login) {
      if (p.mode === "memory" || p.mode === "sticky") mem[target] = { from: arrive + WORK / 2, until: p.crash && target === 0 ? CRASH_AT : Infinity };
      if (p.mode === "store") {
        // save it in the store on the way
        const sx = SERVER_X + BOX_W / 2;
        flights.push({ id: `save${i}`, start: arrive, dur: STORE_LEG, path: [{ x: sx, y: y - 6 }, { x: STORE.x - 56, y: 192 }], label: "save 42 → Mo", color: "#c2389a" });
        storeFrom = arrive + STORE_LEG;
        t = arrive + STORE_LEG + WORK;
      }
    }

    const backLabel = login ? (p.mode === "token" ? "signed token" : "cookie: 42") : ok ? "Hi Mo 👋" : "401 log in";
    const color = ok ? PACKET_COLORS.response : PACKET_COLORS.fail;
    flights.push({ id: `b${i}`, start: t, dur: LEG * legs, path: outPath(y), label: backLabel, color, linear: true });
    const end = t + LEG * legs;
    if (login && p.mode === "token") tokenFrom = end;
    reqs.push({ start, arrive, end, target, ok, login });
  }

  const total = 300 + REQUESTS * SPACING + 400;
  return { total, flights, reqs, mem, storeFrom, tokenFrom, lookups };
}

function ServerBox({ y, label, rows, down, handled, working }: { y: number; label: string; rows: string[]; down: boolean; handled: number; working: boolean }) {
  const stroke = down ? "#9a948a" : working ? "#c2389a" : "#2f6fea";
  return (
    <g transform={`translate(${SERVER_X} ${y})`}>
      <rect x={-BOX_W / 2} y={-BOX_H / 2} width={BOX_W} height={BOX_H} rx={14} fill={down ? "#ece8e1" : "#f3f6ff"} stroke={stroke} strokeWidth={2.5} />
      <text x={-BOX_W / 2 + 12} y={-BOX_H / 2 + 19} fontSize={12.5} fontWeight={800} fill="#1f2430">
        {label}
      </text>
      <text x={BOX_W / 2 - 12} y={-BOX_H / 2 + 19} textAnchor="end" fontSize={11} fill="#5b6272">
        handled {handled}
      </text>
      <rect x={-BOX_W / 2 + 10} y={-6} width={BOX_W - 20} height={34} rx={8} fill="#fff" stroke="#d9d1c3" />
      <text x={-BOX_W / 2 + 18} y={7} fontSize={9.5} fontWeight={800} fill="#8a8f9c" letterSpacing={0.5}>
        MEMORY
      </text>
      <text x={-BOX_W / 2 + 18} y={22} fontSize={12} fontWeight={700} fill={down ? "#d64545" : rows.length ? "#1f2430" : "#8a8f9c"} fontFamily="var(--font-geist-mono)">
        {down ? "crashed: all gone" : rows.length ? rows.join("  ") : "(no sessions)"}
      </text>
    </g>
  );
}

function SessionStore({ rows, busy }: { rows: string[]; busy: boolean }) {
  const stroke = busy ? "#c2389a" : "#5b6272";
  return (
    <g transform={`translate(${STORE.x} ${STORE.y})`}>
      <path d="M-54 -38 v76 a54 14 0 0 0 108 0 v-76" fill="#fbe8f3" stroke={stroke} strokeWidth={2.5} />
      <ellipse cx={0} cy={-38} rx={54} ry={14} fill="#fff" stroke={stroke} strokeWidth={2.5} />
      <text x={0} y={-2} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f2430">
        Session store
      </text>
      <text x={0} y={22} textAnchor="middle" fontSize={12} fontWeight={700} fill={rows.length ? "#1f2430" : "#8a8f9c"} fontFamily="var(--font-geist-mono)">
        {rows.length ? rows[0] : "(empty)"}
      </text>
      <text x={0} y={76} textAnchor="middle" fontSize={11} fill="#5b6272">
        e.g. Redis
      </text>
    </g>
  );
}

const MODE_LB: Record<Mode, string> = { memory: "takes turns", sticky: "sticky: Mo → same server", store: "takes turns", token: "takes turns" };

export default function StatelessSessionsScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 2200);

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

  const n = params.servers;
  const finished = run.reqs.filter((r) => r.end <= t);
  const last = finished.at(-1);
  const inFlight = run.reqs.find((r) => r.start <= t && r.end > t);
  const status = inFlight
    ? { text: "loading…", tone: "wait" as const }
    : last
      ? last.ok
        ? { text: last.login ? "logged in ✓" : "Hi Mo 👋", tone: "ok" as const }
        : { text: last.target === null ? "site down" : "logged out!", tone: "fail" as const }
      : undefined;
  const views = finished.filter((r) => !r.login);
  const recognised = views.filter((r) => r.ok).length;
  const loggedOut = views.length - recognised;
  const loggedIn = !!run.reqs[0] && run.reqs[0].end <= t && run.reqs[0].ok;
  const lookups = run.lookups.filter((x) => x <= t).length;

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Mo's requests going through a load balancer to servers that keep or share login sessions">
          {/* wires */}
          {n > 1 && <line x1={124} y1={200} x2={LB.x - 36} y2={200} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />}
          {Array.from({ length: n }).map((_, i) => (
            <line key={i} x1={n > 1 ? LB.x + 36 : 124} y1={200} x2={SERVER_X - BOX_W / 2} y2={serverY(i, n)} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
          ))}
          {params.mode === "store" &&
            Array.from({ length: n }).map((_, i) => (
              <line key={`st${i}`} x1={SERVER_X + BOX_W / 2} y1={serverY(i, n)} x2={STORE.x - 54} y2={200} stroke="#f0d3e6" strokeWidth={3} strokeDasharray="4 6" />
            ))}

          <Laptop x={USER.x} y={USER.y} label="Mo's browser" status={status} />
          {loggedIn && (
            <g transform={`translate(${USER.x} ${USER.y + 64})`}>
              <rect x={-52} y={-11} width={104} height={22} rx={11} fill={params.mode === "token" ? "#fff1d6" : "#efeae1"} stroke="#d9d1c3" />
              <text x={0} y={4} textAnchor="middle" fontSize={11} fontWeight={700} fill="#1f2430">
                {params.mode === "token" ? "token: Mo · signed" : "🍪 session=42"}
              </text>
            </g>
          )}

          {n > 1 && (
            <g transform={`translate(${LB.x} ${LB.y})`}>
              <rect x={-36} y={-28} width={72} height={56} rx={16} fill="#fbe8f3" stroke="#c2389a" strokeWidth={2.5} />
              <path d="M-18 0 h12 M-6 0 l16 -14 M-6 0 l16 14 M-6 0 h16" stroke="#c2389a" strokeWidth={2.5} fill="none" strokeLinecap="round" opacity={0.6} />
              <text x={0} y={-38} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
                Load balancer
              </text>
              <text x={0} y={46} textAnchor="middle" fontSize={11} fontWeight={700} fill="#a12a7f">
                {MODE_LB[params.mode]}
              </text>
            </g>
          )}

          {Array.from({ length: n }).map((_, i) => {
            const m = run.mem[i];
            const has = t >= m.from && t < m.until;
            const down = params.crash && i === 0 && t >= CRASH_AT;
            const handled = run.reqs.filter((r) => r.target === i && r.arrive <= t).length;
            const working = run.reqs.some((r) => r.target === i && t >= r.arrive && t < r.end - LEG * (n > 1 ? 2 : 1));
            return <ServerBox key={i} y={serverY(i, n)} label={`Server ${i + 1}`} rows={has ? ["42 → Mo"] : []} down={down} handled={handled} working={working} />;
          })}

          {params.mode === "store" && <SessionStore rows={t >= run.storeFrom ? ["42 → Mo"] : []} busy={run.lookups.some((x) => t >= x && t < x + STORE_LEG * 2)} />}
          {params.mode === "token" && (
            <text x={STORE.x} y={204} textAnchor="middle" fontSize={12} fill="#5b6272">
              <tspan x={STORE.x} dy={0} fontWeight={800} fill="#1f2430">No store needed:</tspan>
              <tspan x={STORE.x} dy={18}>each server checks</tspan>
              <tspan x={STORE.x} dy={18}>the token&apos;s signature</tspan>
            </text>
          )}

          <Flights flights={run.flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Choice
            label="Where the session lives"
            value={params.mode}
            options={[
              { value: "memory", label: "Server memory" },
              { value: "sticky", label: "Memory + sticky" },
              { value: "store", label: "Shared store" },
              { value: "token", label: "Signed token" },
            ]}
            onChange={(v) => set("mode", v)}
          />
          <Choice
            label="Servers"
            value={params.servers}
            options={[
              { value: 1, label: "1" },
              { value: 2, label: "2" },
              { value: 3, label: "3" },
            ]}
            onChange={(v) => set("servers", v)}
          />
          <Toggle label="Server 1 crashes halfway" checked={params.crash} onChange={(v) => set("crash", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Recognised as Mo" value={`${recognised} / ${REQUESTS - 1}`} tone={recognised === views.length && views.length ? "good" : undefined} />
          <Metric label="Looked logged out" value={String(loggedOut)} tone={loggedOut ? "bad" : undefined} />
          <Metric label="Extra store lookups" value={String(lookups)} />
          <Metric label="Server memory used" value={params.mode === "memory" || params.mode === "sticky" ? "yes" : "none"} tone={params.mode === "memory" || params.mode === "sticky" ? "warn" : "good"} />
        </div>
      }
    />
  );
}
