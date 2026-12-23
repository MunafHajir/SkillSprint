"use client";

import { useRef, useState } from "react";
import { Metric, Slider, Toggle } from "@/components/scene/Controls";
import { dist, flightAt, type Flight, type Pt } from "@/components/scene/path";
import { Flights, Laptop, NameServer, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useTicker } from "@/components/scene/useTicker";

type Params = { ttl: number; authUp: boolean; warm: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "Names are for humans",
    caption: (
      <>
        You type <code>example.com</code>, but computers connect to <b>IP addresses</b>. <b>DNS</b> (the Domain Name
        System) is the internet&apos;s phone book: it turns a name into an IP. Watch your laptop look one up.
      </>
    ),
    preset: { ttl: 60, authUp: true, warm: false },
  },
  {
    title: "Ask the resolver",
    caption: (
      <>
        Your laptop doesn&apos;t search the internet itself. It asks one <b>recursive resolver</b> (run by your ISP, or
        public ones like <code>1.1.1.1</code> and <code>8.8.8.8</code>). The resolver does the legwork and hands back
        the answer.
      </>
    ),
    preset: { ttl: 60, authUp: true, warm: false },
  },
  {
    title: "Root → .com → example.com",
    caption: (
      <>
        No single server knows every name. The resolver asks a <b>root server</b> (&quot;ask the .com servers&quot;),
        then the <b>.com TLD server</b> (&quot;ask example.com&apos;s name server&quot;), then the{" "}
        <b>authoritative server</b>, which finally knows the IP.
      </>
    ),
    preset: { ttl: 60, authUp: true, warm: false },
  },
  {
    title: "Remember the answer (TTL)",
    caption: (
      <>
        The answer comes with a <b>TTL</b> (time to live): how many seconds it may be <b>cached</b>. Until then, the
        resolver answers straight from its cache: one short hop instead of four. Most lookups work like this. (The clock
        here runs 10× fast.)
      </>
    ),
    preset: { ttl: 120, authUp: true, warm: false },
  },
  {
    title: "A short TTL",
    caption: (
      <>
        With a TTL of just <b>5 seconds</b>, the cached answer expires before the next lookup, so <b>every lookup</b> goes
        all the way round again. Short TTLs let you change an IP quickly; long TTLs make lookups faster.
      </>
    ),
    preset: { ttl: 5, authUp: true, warm: false },
  },
  {
    title: "When a name server is down",
    caption: (
      <>
        example.com&apos;s name server is <b className="text-bad">down</b>. Lookups still work while the cached answer is
        valid, but once the TTL runs out, the resolver can&apos;t get a new answer and lookups <b>fail</b>. The site is
        &quot;down&quot; even though its web server is fine.
      </>
    ),
    preset: { ttl: 60, authUp: false, warm: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Use the settings below. Flush the cache and watch the full lookup again. With the name server down, does a longer
        TTL help? For how long?
      </>
    ),
    preset: { ttl: 60, authUp: true, warm: false },
  },
];

const W = 800;
const H = 440;
type Node = "laptop" | "resolver" | "root" | "tld" | "auth";
const POS: Record<Node, Pt> = {
  laptop: { x: 80, y: 200 },
  resolver: { x: 290, y: 200 },
  root: { x: 590, y: 64 },
  tld: { x: 700, y: 200 },
  auth: { x: 590, y: 336 },
};
const RADIUS: Record<Node, number> = { laptop: 46, resolver: 44, root: 44, tld: 44, auth: 44 };

/** A lane from a to b, shifted sideways so outgoing and returning packets don't overlap. */
function lane(a: Node, b: Node, side: 1 | -1): Pt[] {
  const A = POS[a];
  const B = POS[b];
  const d = dist(A, B);
  const ux = (B.x - A.x) / d;
  const uy = (B.y - A.y) / d;
  const off = { x: -uy * 10 * side, y: ux * 10 * side };
  return [
    { x: A.x + ux * RADIUS[a] + off.x, y: A.y + uy * RADIUS[a] + off.y },
    { x: B.x - ux * RADIUS[b] + off.x, y: B.y - uy * RADIUS[b] + off.y },
  ];
}

const HOP_ANIM = 620;
const TIMEOUT_ANIM = 1600;
const CLOCK = 10; // simulated seconds per real second
const GAP = 1800; // real ms between lookups

type Leg = { from: Node; to: Node; label: string; color: string; model: number; side: 1 | -1 };
type Lookup = { start: number; flights: (Flight & { to: Node })[]; end: number; kind: "hit" | "full" | "fail"; modelMs: number; waitAuth?: [number, number] };
type Sim = {
  t: number;
  cacheUntil: number | null; // in simulated seconds
  lookup: Lookup | null;
  nextAt: number;
  lookups: number;
  hits: number;
  fails: number;
  lastMs: number | null;
  lastOk: boolean | null;
};

const simSeconds = (t: number) => (t / 1000) * CLOCK;

function initial(p: Params): Sim {
  return { t: 0, cacheUntil: p.warm ? p.ttl : null, lookup: null, nextAt: 400, lookups: 0, hits: 0, fails: 0, lastMs: null, lastOk: null };
}

function buildLookup(start: number, cached: boolean, authUp: boolean): Lookup {
  const q = PACKET_COLORS.request;
  const a = PACKET_COLORS.response;
  const legs: Leg[] = [{ from: "laptop", to: "resolver", label: "example.com?", color: q, model: 10, side: 1 }];
  let kind: Lookup["kind"] = "hit";
  let waitAuth: [number, number] | undefined;
  if (cached) {
    legs.push({ from: "resolver", to: "laptop", label: "93.184.215.14 (cached)", color: a, model: 10, side: 1 });
  } else {
    kind = authUp ? "full" : "fail";
    legs.push(
      { from: "resolver", to: "root", label: "example.com?", color: q, model: 25, side: 1 },
      { from: "root", to: "resolver", label: "ask .com", color: a, model: 25, side: 1 },
      { from: "resolver", to: "tld", label: "example.com?", color: q, model: 25, side: 1 },
      { from: "tld", to: "resolver", label: "ask ns.example.com", color: a, model: 25, side: 1 },
      { from: "resolver", to: "auth", label: "example.com?", color: q, model: 25, side: 1 },
    );
    if (authUp) {
      legs.push(
        { from: "auth", to: "resolver", label: "93.184.215.14", color: a, model: 25, side: 1 },
        { from: "resolver", to: "laptop", label: "93.184.215.14", color: a, model: 10, side: 1 },
      );
    } else {
      legs.push({ from: "resolver", to: "laptop", label: "SERVFAIL", color: PACKET_COLORS.fail, model: 10, side: 1 });
    }
  }
  let t = start;
  let modelMs = 0;
  const flights: Lookup["flights"] = [];
  legs.forEach((l, i) => {
    flights.push({ id: `${start}-${i}`, start: t, dur: HOP_ANIM, path: lane(l.from, l.to, l.side), label: l.label, color: l.color, to: l.to });
    t += HOP_ANIM;
    modelMs += l.model;
    // the query to a dead name server just hangs until the resolver gives up
    if (kind === "fail" && l.to === "auth") {
      waitAuth = [t, t + TIMEOUT_ANIM];
      t += TIMEOUT_ANIM;
      modelMs += 2000;
    }
  });
  return { start, flights, end: t, kind, modelMs, waitAuth };
}

function step(s: Sim, p: Params, dt: number): Sim {
  const t = s.t + dt;
  const now = simSeconds(t);
  let next: Sim = { ...s, t };
  if (!s.lookup && t >= s.nextAt) {
    const cached = s.cacheUntil !== null && s.cacheUntil > now;
    next = { ...next, lookup: buildLookup(t, cached, p.authUp) };
  }
  const lk = next.lookup;
  if (lk && t >= lk.end) {
    const ok = lk.kind !== "fail";
    next = {
      ...next,
      lookup: null,
      nextAt: t + GAP,
      lookups: s.lookups + 1,
      hits: s.hits + (lk.kind === "hit" ? 1 : 0),
      fails: s.fails + (ok ? 0 : 1),
      lastMs: lk.modelMs,
      lastOk: ok,
      cacheUntil: lk.kind === "full" ? now + p.ttl : s.cacheUntil,
    };
  }
  return next;
}

export default function DnsScene() {
  const [stepIdx, setStepIdx] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const [sim, setSim] = useState<Sim>(() => initial(STEPS[0].preset));
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useTicker((dt) => setSim((s) => step(s, paramsRef.current, dt)));

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, i));
    setStepIdx(next);
    setParams(STEPS[next].preset);
    setSim(initial(STEPS[next].preset));
  };
  const set = <K extends keyof Params>(k: K, v: Params[K]) => setParams((p) => ({ ...p, [k]: v }));

  const now = simSeconds(sim.t);
  const lk = sim.lookup;
  const flights = lk?.flights ?? [];
  const inFlight = flights.filter((f) => flightAt(f, sim.t));
  const busy = (n: Node) => inFlight.some((f) => f.to === n);
  const waiting = lk?.waitAuth && sim.t >= lk.waitAuth[0] && sim.t < lk.waitAuth[1];
  const left = sim.cacheUntil !== null ? Math.ceil(sim.cacheUntil - now) : null;
  const cacheText = left === null ? "empty" : left > 0 ? `example.com → 93.184.215.14` : "example.com (expired)";

  const laptopStatus = lk
    ? { text: "looking up…", tone: "wait" as const }
    : sim.lastOk === null
      ? undefined
      : sim.lastOk
        ? { text: "got IP ✓", tone: "ok" as const }
        : { text: "failed", tone: "fail" as const };

  return (
    <StoryPlayer
      steps={STEPS}
      step={stepIdx}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="A DNS lookup going from a laptop through a resolver to root, TLD and authoritative name servers">
          {/* faint wires */}
          {(["root", "tld", "auth"] as Node[]).map((n) => (
            <line key={n} x1={POS.resolver.x} y1={POS.resolver.y} x2={POS[n].x} y2={POS[n].y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
          ))}
          <line x1={POS.laptop.x} y1={POS.laptop.y} x2={POS.resolver.x} y2={POS.resolver.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />

          <Laptop x={POS.laptop.x} y={POS.laptop.y} label="Your laptop" status={laptopStatus} />
          <NameServer x={POS.resolver.x} y={POS.resolver.y} role="resolver" label="Recursive resolver" active={busy("resolver")} />
          <NameServer x={POS.root.x} y={POS.root.y} role="root  ." label="Root server" active={busy("root")} />
          <NameServer x={POS.tld.x} y={POS.tld.y} role=".com" label="TLD server" active={busy("tld")} />
          <NameServer x={POS.auth.x} y={POS.auth.y} role="ns" label="example.com's name server" active={busy("auth")} down={!params.authUp} />
          {waiting && (
            <text x={POS.auth.x - 56} y={POS.auth.y - 44} textAnchor="end" fontSize={12} fontWeight={700} fill="#d64545">
              no answer… ⏳
            </text>
          )}

          {/* resolver cache */}
          <g transform={`translate(${POS.resolver.x - 120} ${POS.resolver.y + 76})`}>
            <rect width={240} height={58} rx={12} fill="#fff" stroke={left !== null && left > 0 ? "#1f9d63" : "#e7e1d7"} strokeWidth={2} />
            <text x={12} y={20} fontSize={11} fontWeight={800} fill="#5b6272">
              RESOLVER CACHE
            </text>
            <text x={12} y={40} fontSize={12} fontFamily="var(--font-geist-mono)" fill={left !== null && left > 0 ? "#1f2430" : "#9a948a"}>
              {cacheText}
            </text>
            {left !== null && left > 0 && (
              <text x={228} y={20} textAnchor="end" fontSize={11} fontWeight={800} fill="#1f9d63" fontFamily="var(--font-geist-mono)">
                TTL {left}s
              </text>
            )}
          </g>

          <Flights flights={flights} t={sim.t} />

          <text x={20} y={H - 16} fontSize={11.5} fill="#5b6272">
            ⏱ clock runs 10× fast · lookup every few seconds
          </text>
        </svg>
      }
      settings={
        <>
          <Slider label="TTL of the answer" value={params.ttl} min={5} max={300} step={5} format={(v) => `${v} s`} onChange={(v) => set("ttl", v)} />
          <Toggle label="example.com's name server is up" checked={params.authUp} onChange={(v) => set("authUp", v)} />
          <button
            type="button"
            onClick={() => setSim((s) => ({ ...s, cacheUntil: null }))}
            className="rounded-full border border-concept px-4 py-1.5 text-sm font-semibold text-concept hover:bg-concept-soft"
          >
            Flush the resolver cache
          </button>
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Lookups" value={String(sim.lookups)} />
          <Metric label="Answered from cache" value={String(sim.hits)} tone={sim.hits ? "good" : undefined} />
          <Metric
            label="Last lookup took"
            value={sim.lastMs === null ? "–" : sim.lastMs >= 1000 ? `${(sim.lastMs / 1000).toFixed(1)} s` : `${sim.lastMs} ms`}
            tone={sim.lastMs === null ? undefined : sim.lastMs > 1000 ? "bad" : sim.lastMs > 50 ? "warn" : "good"}
          />
          <Metric label="Failed" value={String(sim.fails)} tone={sim.fails ? "bad" : undefined} />
        </div>
      }
    />
  );
}
