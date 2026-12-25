"use client";

import { useCallback, useState } from "react";
import { Choice, Metric } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Limit = "none" | "global" | "bucket" | "fixed";
type Bot = "flood" | "edge" | "off";
type Params = { limit: Limit; bot: Bot };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "No limit",
    caption: (
      <>
        A scraper bot sends <b>15 requests a second</b>. Snip&apos;s servers can handle about 10. Without a limit, the bot
        overloads them and <b>Mo&apos;s normal requests start failing</b> too (red marks on Mo&apos;s line).
      </>
    ),
    preset: { limit: "none", bot: "flood" },
  },
  {
    title: "One global limit",
    caption: (
      <>
        Add a single limit of <b>8 requests a second for everyone together</b>. The servers are safe now, but the bot uses
        up almost the whole allowance, so <b>Mo gets 429s</b> as well. A global limit alone isn&apos;t fair.
      </>
    ),
    preset: { limit: "global", bot: "flood" },
  },
  {
    title: "A limit per client",
    caption: (
      <>
        Give <b>each client its own token bucket</b>: up to 5 tokens, refilled at 2 per second, one token per request. The
        bot empties its bucket and gets <b>429</b>; Mo&apos;s bucket is separate, so Mo never notices.
      </>
    ),
    preset: { limit: "bucket", bot: "flood" },
  },
  {
    title: "Bursts are fine",
    caption: (
      <>
        At 5 seconds Mo opens the app and it fires <b>4 requests at once</b>. Mo&apos;s bucket had saved up tokens, so the
        burst goes straight through. Token buckets allow short bursts, but nobody can <b>sustain</b> more than the refill
        rate.
      </>
    ),
    preset: { limit: "bucket", bot: "off" },
  },
  {
    title: "Fixed windows have edges",
    caption: (
      <>
        A simpler limit, <b>5 per clock second</b>, resets at each second mark (dashed lines). A clever bot sends 5 just
        before a mark and 5 just after: <b>10 requests in a blink</b>, all allowed. Sliding windows and token buckets
        avoid this.
      </>
    ),
    preset: { limit: "fixed", bot: "edge" },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Try each limit against the flooding bot and the edge-timing bot. Which keeps Mo at 100% success while blocking the
        most bot requests?
      </>
    ),
    preset: { limit: "none", bot: "edge" },
  },
];

const SIM_S = 10;
const CAP_SERVER = 10; // requests per second the servers can handle
const B_CAP = 5;
const B_REFILL = 2;
const G_CAP = 2;
const G_REFILL = 8;
const ANIM_MS = 10000;

type Ev = { t: number; who: "bot" | "mo"; ok: boolean; why?: "429" | "overload" };
type Run = { total: number; events: Ev[]; tokens: { t: number; bot: number; mo: number; global: number }[] };

function simulate(p: Params): Run {
  const reqs: { t: number; who: "bot" | "mo" }[] = [];
  if (p.bot === "flood") for (let t = 0.05; t < SIM_S; t += 1 / 15) reqs.push({ t: +t.toFixed(3), who: "bot" });
  if (p.bot === "edge")
    for (let s = 1; s < SIM_S; s++) {
      for (let i = 0; i < 5; i++) reqs.push({ t: s - 0.06 + i * 0.01, who: "bot" });
      for (let i = 0; i < 5; i++) reqs.push({ t: s + 0.01 + i * 0.01, who: "bot" });
    }
  for (let t = 0.4; t < SIM_S; t += 1.25) reqs.push({ t: +t.toFixed(3), who: "mo" });
  for (let i = 0; i < 4; i++) reqs.push({ t: 5 + i * 0.03, who: "mo" });
  reqs.sort((a, b) => a.t - b.t);

  const buckets = { bot: { tokens: B_CAP, last: 0 }, mo: { tokens: B_CAP, last: 0 } };
  const global = { tokens: G_CAP, last: 0 };
  const windows: Record<string, number> = {};
  const accepted: number[] = [];
  const events: Ev[] = [];
  const tokens: Run["tokens"] = [];
  const refill = (b: { tokens: number; last: number }, t: number, cap: number, rate: number) => {
    b.tokens = Math.min(cap, b.tokens + (t - b.last) * rate);
    b.last = t;
  };

  for (const r of reqs) {
    let ok = true;
    let why: Ev["why"];
    if (p.limit === "bucket") {
      const b = buckets[r.who];
      refill(b, r.t, B_CAP, B_REFILL);
      if (b.tokens >= 1) b.tokens -= 1;
      else ok = false;
    } else if (p.limit === "global") {
      refill(global, r.t, G_CAP, G_REFILL);
      if (global.tokens >= 1) global.tokens -= 1;
      else ok = false;
    } else if (p.limit === "fixed") {
      const key = `${r.who}:${Math.floor(r.t)}`;
      windows[key] = (windows[key] || 0) + 1;
      ok = windows[key] <= 5;
    }
    if (!ok) why = "429";
    if (ok) {
      // the servers: more than CAP_SERVER accepted in the last second means overload
      const recent = accepted.filter((x) => x > r.t - 1).length;
      if (recent >= CAP_SERVER) {
        ok = false;
        why = "overload";
      } else accepted.push(r.t);
    }
    events.push({ t: r.t, who: r.who, ok, why });
  }
  // token levels for drawing
  const tb = { bot: { tokens: B_CAP, last: 0 }, mo: { tokens: B_CAP, last: 0 } };
  const tg = { tokens: G_CAP, last: 0 };
  let ri = 0;
  for (let t = 0; t <= SIM_S; t += 0.05) {
    while (ri < reqs.length && reqs[ri].t <= t) {
      const r = reqs[ri++];
      if (p.limit === "bucket") {
        const b = tb[r.who];
        refill(b, r.t, B_CAP, B_REFILL);
        if (b.tokens >= 1) b.tokens -= 1;
      }
      if (p.limit === "global") {
        refill(tg, r.t, G_CAP, G_REFILL);
        if (tg.tokens >= 1) tg.tokens -= 1;
      }
    }
    refill(tb.bot, t, B_CAP, B_REFILL);
    refill(tb.mo, t, B_CAP, B_REFILL);
    refill(tg, t, G_CAP, G_REFILL);
    tokens.push({ t, bot: tb.bot.tokens, mo: tb.mo.tokens, global: tg.tokens });
  }
  return { total: ANIM_MS, events, tokens };
}

const W = 800;
const H = 420;
const TL = { x: 90, w: 680 };
const xOf = (t: number) => TL.x + (t / SIM_S) * TL.w;

function Bucket({ x, y, label, tokens, cap, color }: { x: number; y: number; label: string; tokens: number; cap: number; color: string }) {
  const level = Math.max(0, Math.min(1, tokens / cap));
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d="M-30 -36 L-24 30 Q0 38 24 30 L30 -36" fill="#fff" stroke="#5b6272" strokeWidth={2.5} />
      <clipPath id={`clip-${label}`}>
        <path d="M-30 -36 L-24 30 Q0 38 24 30 L30 -36 Z" />
      </clipPath>
      <rect x={-32} y={30 - 66 * level} width={64} height={66 * level + 8} fill={color} opacity={0.35} clipPath={`url(#clip-${label})`} />
      {Array.from({ length: Math.floor(tokens) }).map((_, i) => (
        <circle key={i} cx={-14 + (i % 3) * 14} cy={22 - Math.floor(i / 3) * 14} r={5.5} fill={color} />
      ))}
      <text x={0} y={-44} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#1f2430">
        {label}
      </text>
      <text x={0} y={52} textAnchor="middle" fontSize={10.5} fill="#5b6272" fontFamily="var(--font-geist-mono)">
        {tokens.toFixed(1)} / {cap}
      </text>
    </g>
  );
}

export default function RateLimitingScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => simulate(params), [params]);
  const { run, t, restart } = useLoopRun(build, 1600);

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

  const now = (t / ANIM_MS) * SIM_S;
  const shown = run.events.filter((e) => e.t <= now);
  const tok = run.tokens[Math.min(run.tokens.length - 1, Math.floor(now / 0.05))];
  const mo = run.events.filter((e) => e.who === "mo");
  const moOk = mo.filter((e) => e.ok).length;
  const bot = run.events.filter((e) => e.who === "bot");
  const botBlocked = bot.filter((e) => e.why === "429").length;
  const overloads = run.events.filter((e) => e.why === "overload").length;
  // most requests let through within any 100 ms
  const okTimes = run.events.filter((e) => e.ok && e.who === "bot").map((e) => e.t);
  const burst = okTimes.reduce((m, x) => Math.max(m, okTimes.filter((y) => y >= x && y < x + 0.1).length), 0);

  const lane = (who: "bot" | "mo", y: number, label: string) => (
    <g>
      <text x={TL.x - 12} y={y + 4} textAnchor="end" fontSize={12} fontWeight={800} fill="#1f2430">
        {label}
      </text>
      <line x1={TL.x} x2={TL.x + TL.w} y1={y} y2={y} stroke="#e7e1d7" strokeWidth={2} />
      {shown
        .filter((e) => e.who === who)
        .map((e, i) => (
          <line key={i} x1={xOf(e.t)} x2={xOf(e.t)} y1={y - 12} y2={y + 12} stroke={e.ok ? "#1f9d63" : e.why === "429" ? "#c77700" : "#d64545"} strokeWidth={2.5} />
        ))}
    </g>
  );

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Requests from a bot and from Mo over time, allowed or rejected by a rate limiter">
          {/* limiter state */}
          <text x={30} y={30} fontSize={12} fontWeight={800} fill="#1f2430">
            {params.limit === "none" ? "No rate limit" : params.limit === "global" ? "One shared bucket: 2 tokens, +8/s" : params.limit === "bucket" ? "A bucket per client: 5 tokens, +2/s" : "Fixed window: 5 per clock second, per client"}
          </text>
          {params.limit === "bucket" && (
            <>
              <Bucket x={120} y={110} label="bot" tokens={tok.bot} cap={B_CAP} color="#1f2430" />
              <Bucket x={250} y={110} label="mo" tokens={tok.mo} cap={B_CAP} color="#2f6fea" />
            </>
          )}
          {params.limit === "global" && <Bucket x={180} y={110} label="everyone" tokens={tok.global} cap={G_CAP} color="#c2389a" />}
          {(params.limit === "none" || params.limit === "fixed") && (
            <text x={30} y={60} fontSize={11.5} fill="#5b6272">
              {params.limit === "none" ? "Every request goes straight to the servers." : "Counters reset to 0 at every second mark (dashed lines below)."}
            </text>
          )}

          {/* servers */}
          <g transform="translate(560 100)">
            <rect x={-115} y={-46} width={230} height={92} rx={16} fill={overloads ? "#fdecec" : "#f3f6ff"} stroke={overloads ? "#d64545" : "#2f6fea"} strokeWidth={2.5} />
            <text x={0} y={-18} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f2430">
              Snip servers
            </text>
            <text x={0} y={2} textAnchor="middle" fontSize={11} fill="#5b6272">
              handle about {CAP_SERVER} req/s
            </text>
            <text x={0} y={24} textAnchor="middle" fontSize={11.5} fontWeight={800} fill={overloads ? "#d64545" : "#17784b"}>
              {overloads ? `overloaded: ${overloads} request${overloads === 1 ? "" : "s"} dropped` : "comfortable"}
            </text>
          </g>

          {/* timeline */}
          <g>
            {params.limit === "fixed" &&
              Array.from({ length: SIM_S + 1 }).map((_, s) => <line key={s} x1={xOf(s)} x2={xOf(s)} y1={222} y2={350} stroke="#c2389a" strokeDasharray="4 4" opacity={0.5} />)}
            {lane("bot", 250, "bot")}
            {lane("mo", 320, "Mo")}
            {[0, 2, 4, 6, 8, 10].map((s) => (
              <text key={s} x={xOf(s)} y={372} textAnchor="middle" fontSize={11} fill="#5b6272">
                {s}s
              </text>
            ))}
            <line x1={xOf(Math.min(now, SIM_S))} x2={xOf(Math.min(now, SIM_S))} y1={222} y2={350} stroke="#1f2430" opacity={0.3} />
          </g>
          <g fontSize={11.5} fontWeight={700} transform={`translate(${TL.x} 400)`}>
            <line x1={0} x2={14} y1={-4} y2={-4} stroke="#1f9d63" strokeWidth={3} />
            <text x={20} y={0} fill="#1f2430">allowed</text>
            <line x1={100} x2={114} y1={-4} y2={-4} stroke="#c77700" strokeWidth={3} />
            <text x={120} y={0} fill="#1f2430">429 (rate limited)</text>
            <line x1={260} x2={274} y1={-4} y2={-4} stroke="#d64545" strokeWidth={3} />
            <text x={280} y={0} fill="#1f2430">failed: servers overloaded</text>
          </g>
        </svg>
      }
      settings={
        <>
          <Choice
            label="Rate limit"
            value={params.limit}
            options={[
              { value: "none", label: "None" },
              { value: "global", label: "One global limit" },
              { value: "bucket", label: "Token bucket per client" },
              { value: "fixed", label: "Fixed window per client" },
            ]}
            onChange={(v) => set("limit", v)}
          />
          <Choice
            label="The bot"
            value={params.bot}
            options={[
              { value: "flood", label: "Floods (15/s)" },
              { value: "edge", label: "Times the window edges" },
              { value: "off", label: "Gone" },
            ]}
            onChange={(v) => set("bot", v)}
          />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Mo's requests that worked" value={`${moOk} / ${mo.length}`} tone={moOk === mo.length ? "good" : "bad"} />
          <Metric label="Bot requests blocked (429)" value={String(botBlocked)} tone={botBlocked ? "good" : undefined} />
          <Metric label="Dropped by overload" value={String(overloads)} tone={overloads ? "bad" : "good"} />
          <Metric label="Bot's biggest burst (100 ms)" value={`${burst} requests`} tone={burst >= 8 ? "warn" : undefined} />
        </div>
      }
    />
  );
}
