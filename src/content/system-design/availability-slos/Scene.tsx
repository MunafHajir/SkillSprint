"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Params = { chain: boolean; thirdParty: boolean; twoApps: boolean; twoDbs: boolean; slo: number };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "One server, three nines",
    caption: (
      <>
        Snip on <b>one server</b> that&apos;s up <b>99.9%</b> of the time. Sounds great, but 0.1% of a year is{" "}
        <b>almost 9 hours</b> of downtime (the red slivers on the year bar).
      </>
    ),
    preset: { chain: false, thirdParty: false, twoApps: false, twoDbs: false, slo: 99.9 },
  },
  {
    title: "Chains multiply",
    caption: (
      <>
        A real request needs <b>DNS, a load balancer, an app server and the database</b>, each 99.9%. All four must work,
        so their availabilities <b>multiply</b>: 99.6%, about <b>35 hours</b> down a year.
      </>
    ),
    preset: { chain: true, thirdParty: false, twoApps: false, twoDbs: false, slo: 99.9 },
  },
  {
    title: "One weak link",
    caption: (
      <>
        Checkout also calls a <b>payment provider</b> that manages 99.5%. Now the whole chain can never beat 99.5%: one
        weak dependency sets the ceiling for everything behind it.
      </>
    ),
    preset: { chain: true, thirdParty: true, twoApps: false, twoDbs: false, slo: 99.9 },
  },
  {
    title: "Redundancy adds nines",
    caption: (
      <>
        Run <b>two app servers</b> and a <b>database replica</b> with failover. A pair is only down when <b>both</b> are
        down at once, so each pair is close to 99.9999%. The chain climbs back up, and now the single DNS and load
        balancer are the weak links.
      </>
    ),
    preset: { chain: true, thirdParty: false, twoApps: true, twoDbs: true, slo: 99.9 },
  },
  {
    title: "SLOs and error budgets",
    caption: (
      <>
        Snip sets an <b>SLO of 99.9%</b> per month: that allows about <b>43 minutes</b> of failure, the{" "}
        <b>error budget</b>. Watch this month&apos;s incidents eat into it: by day 27 it&apos;s <b>gone</b>. Budget left
        means ship freely; budget gone means freeze risky releases and fix reliability.
      </>
    ),
    preset: { chain: true, thirdParty: false, twoApps: true, twoDbs: true, slo: 99.9 },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Which change adds the most nines? Try a 99.99% SLO: does this month&apos;s budget survive? What would you need to
        reach it?
      </>
    ),
    preset: { chain: true, thirdParty: true, twoApps: false, twoDbs: false, slo: 99.95 },
  },
];

type Part = { name: string; a: number; pair?: boolean };
const W = 800;
const H = 420;
const INCIDENTS = [
  { day: 4, min: 12, what: "bad deploy" },
  { day: 13, min: 18, what: "DB failover" },
  { day: 20, min: 9, what: "DNS slowness" },
  { day: 27, min: 7, what: "config error" },
];

const pct = (a: number) => {
  const p = a * 100;
  return p >= 99.9999 ? ">99.9999%" : `${p.toFixed(p >= 99.99 ? 4 : p >= 99 ? 2 : 1)}%`;
};
const dur = (hours: number) => (hours >= 48 ? `${(hours / 24).toFixed(1)} days` : hours >= 1 ? `${hours.toFixed(1)} h` : `${Math.round(hours * 60)} min`);

export default function AvailabilityScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => ({ total: 6000 }), []);
  const { t, restart } = useLoopRun(build, 1800);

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

  const parts: Part[] = params.chain
    ? [
        { name: "DNS", a: 0.999 },
        { name: "Load balancer", a: 0.999 },
        { name: "App server", a: 0.999, pair: params.twoApps },
        { name: "Database", a: 0.999, pair: params.twoDbs },
        ...(params.thirdParty ? [{ name: "Payment API", a: 0.995 }] : []),
      ]
    : [{ name: "Snip server", a: 0.999 }];
  const eff = (p: Part) => (p.pair ? 1 - (1 - p.a) ** 2 : p.a);
  const total = parts.reduce((acc, p) => acc * eff(p), 1);
  const downYearH = (1 - total) * 365 * 24;
  const budgetMin = (1 - params.slo / 100) * 30 * 24 * 60;
  const progress = Math.min(1, t / 5200);
  const shown = INCIDENTS.filter((i) => i.day / 30 <= progress);
  const used = shown.reduce((a, i) => a + i.min, 0);
  const left = budgetMin - used;
  const budgetStep = step >= 4;

  const boxW = parts.length > 4 ? 118 : 140;
  const gap = (W - 60 - parts.length * boxW) / Math.max(1, parts.length - 1);

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="A chain of components with their availability, a year of downtime and a monthly error budget">
          <text x={30} y={34} fontSize={12} fontWeight={800} fill="#1f2430">
            A request needs every part to work
          </text>
          {parts.map((p, i) => {
            const x = 30 + i * (boxW + gap);
            const weak = p.a < 0.999;
            return (
              <g key={p.name}>
                {i > 0 && <path d={`M${x - gap + 4} 96 H${x - 6}`} stroke="#b8ad9c" strokeWidth={2.5} markerEnd="url(#arrow)" />}
                {p.pair && <rect x={x + 8} y={50} width={boxW} height={78} rx={14} fill="#fff" stroke="#1f9d63" strokeWidth={2} />}
                <rect x={x} y={58} width={boxW} height={78} rx={14} fill={weak ? "#fff1d6" : p.pair ? "#e6f6ef" : "#f3f6ff"} stroke={weak ? "#c77700" : p.pair ? "#1f9d63" : "#2f6fea"} strokeWidth={2.5} />
                <text x={x + boxW / 2} y={86} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f2430">
                  {p.name}
                </text>
                <text x={x + boxW / 2} y={106} textAnchor="middle" fontSize={11.5} fontWeight={700} fill="#5b6272" fontFamily="var(--font-geist-mono)">
                  {pct(p.a)}
                  {p.pair ? " ×2" : ""}
                </text>
                {p.pair && (
                  <text x={x + boxW / 2} y={124} textAnchor="middle" fontSize={10.5} fontWeight={800} fill="#17784b" fontFamily="var(--font-geist-mono)">
                    pair: {pct(eff(p))}
                  </text>
                )}
              </g>
            );
          })}
          <defs>
            <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L10 5 L0 10 z" fill="#b8ad9c" />
            </marker>
          </defs>

          <g transform="translate(30 168)">
            <text x={0} y={0} fontSize={12} fontWeight={800} fill="#1f2430">
              Whole chain: {pct(total)}
              <tspan fontWeight={600} fill="#5b6272">
                {"  "}= {parts.map((p) => pct(eff(p)).replace("%", "")).join(" × ")}
              </tspan>
            </text>
            {/* a year */}
            <text x={0} y={30} fontSize={11} fontWeight={800} fill="#8a8f9c" letterSpacing={0.5}>
              ONE YEAR · {dur(downYearH)} DOWN
            </text>
            <rect x={0} y={38} width={740} height={22} rx={6} fill="#e6f6ef" />
            {Array.from({ length: 12 }).map((_, m) => (
              <line key={m} x1={(m * 740) / 12} x2={(m * 740) / 12} y1={38} y2={60} stroke="#fff" strokeWidth={1.5} />
            ))}
            {/* spread the year's downtime across a few outages, drawn at least 2 px wide so they stay visible */}
            {[0.11, 0.34, 0.58, 0.83].map((pos, i) => (
              <rect key={i} x={pos * 740} y={38} width={Math.max(2, (downYearH / 4 / (365 * 24)) * 740)} height={22} fill="#d64545" />
            ))}
          </g>

          {/* error budget */}
          <g transform="translate(30 268)" opacity={budgetStep ? 1 : 0.35}>
            <text x={0} y={0} fontSize={12} fontWeight={800} fill="#1f2430">
              Error budget this month at a {params.slo}% SLO: {Math.round(budgetMin)} min
            </text>
            <rect x={0} y={12} width={740} height={26} rx={8} fill="#efeae1" />
            <rect x={0} y={12} width={Math.max(0, Math.min(1, used / budgetMin)) * 740} height={26} rx={8} fill={left < 0 ? "#d64545" : used / budgetMin > 0.75 ? "#c77700" : "#2f6fea"} />
            <text x={10} y={30} fontSize={11.5} fontWeight={800} fill="#fff">
              {budgetStep ? `${used} min used` : ""}
            </text>
            <text x={732} y={30} textAnchor="end" fontSize={11.5} fontWeight={800} fill={left < 0 ? "#fff" : "#1f2430"}>
              {budgetStep ? (left < 0 ? `over budget by ${Math.round(-left)} min: freeze risky releases` : `${Math.round(left)} min left`) : ""}
            </text>
            {/* the month */}
            <line x1={0} x2={740} y1={70} y2={70} stroke="#d9d1c3" strokeWidth={2} />
            {budgetStep && <line x1={progress * 740} x2={progress * 740} y1={58} y2={82} stroke="#1f2430" strokeWidth={2} opacity={0.4} />}
            {INCIDENTS.map((inc) => {
              const on = budgetStep && inc.day / 30 <= progress;
              const x = (inc.day / 30) * 740;
              return (
                <g key={inc.day} opacity={on ? 1 : 0.25}>
                  <circle cx={x} cy={70} r={7} fill="#d64545" />
                  <text x={x} y={96} textAnchor="middle" fontSize={10.5} fontWeight={700} fill="#1f2430">
                    day {inc.day}: {inc.what}
                  </text>
                  <text x={x} y={110} textAnchor="middle" fontSize={10.5} fill="#5b6272">
                    {inc.min} min
                  </text>
                </g>
              );
            })}
          </g>
        </svg>
      }
      settings={
        <>
          <Toggle label="Full request chain (DNS, LB, app, DB)" checked={params.chain} onChange={(v) => set("chain", v)} />
          <Toggle label="Depends on a 99.5% payment API" checked={params.thirdParty} onChange={(v) => set("thirdParty", v)} />
          <Toggle label="Two app servers" checked={params.twoApps} onChange={(v) => set("twoApps", v)} />
          <Toggle label="Database replica with failover" checked={params.twoDbs} onChange={(v) => set("twoDbs", v)} />
          <Choice
            label="Monthly SLO"
            value={params.slo}
            options={[
              { value: 99.5, label: "99.5%" },
              { value: 99.9, label: "99.9%" },
              { value: 99.95, label: "99.95%" },
              { value: 99.99, label: "99.99%" },
            ]}
            onChange={(v) => set("slo", v)}
          />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Whole chain" value={pct(total)} tone={total >= 0.999 ? "good" : total >= 0.995 ? "warn" : "bad"} />
          <Metric label="Downtime per year" value={dur(downYearH)} tone={downYearH > 24 ? "bad" : downYearH > 4 ? "warn" : "good"} />
          <Metric label="Downtime per month" value={dur(downYearH / 12)} />
          <Metric label="Budget left this month" value={budgetStep ? `${Math.round(left)} min` : "–"} tone={budgetStep ? (left < 0 ? "bad" : "good") : undefined} />
        </div>
      }
    />
  );
}
