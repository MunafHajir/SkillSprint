"use client";

import { useRef, useState } from "react";
import { useTicker } from "@/components/scene/useTicker";
import { Metric, Slider, Toggle } from "@/components/scene/Controls";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { Sparkline } from "@/components/scene/Sparkline";
import { along } from "@/components/scene/path";
import { cdnStats, FILES, initialCdn, legDur, ORIGIN, REGIONS, tickCdn, type CdnParams, type CdnReq, type CdnState } from "./cdnSim";

const W = 800;
const H = 420;

const STEPS: (StoryStep & { preset: CdnParams })[] = [
  {
    title: "One server, users everywhere",
    caption: (
      <>
        Your site runs on one server in <b>Virginia</b> (the <b>origin</b>). Users in five cities load its files: images,
        scripts, styles. The animation runs 6× slower than real life; the numbers are real milliseconds.
      </>
    ),
    preset: { cdn: false, ratePerRegion: 1.5, ttlSec: 30, personal: 0, originDown: false },
  },
  {
    title: "Distance costs time",
    caption: (
      <>
        Signals travel through fibre at about two-thirds of the speed of light. A round trip from <b>Sydney</b> to
        Virginia takes about <b>230 ms</b>, from New York only 15 ms (plus 20 ms of work on the server). A page needs
        dozens of files, so far-away users wait much longer.
      </>
    ),
    preset: { cdn: false, ratePerRegion: 1.5, ttlSec: 30, personal: 0, originDown: false },
  },
  {
    title: "Add a CDN: copies near users",
    caption: (
      <>
        A <b>CDN</b> puts <b>edge servers</b> in cities around the world. Users talk to the nearest one. The first request
        for a file <b>misses</b> and the edge fetches it from the origin; after that, the edge answers by itself in about{" "}
        <b>20 ms</b>.
      </>
    ),
    preset: { cdn: true, ratePerRegion: 1.5, ttlSec: 30, personal: 0, originDown: false },
  },
  {
    title: "The origin gets a break",
    caption: (
      <>
        With 5 cities asking 4 times a second, the origin used to answer every request. Now it only sees the misses: a
        handful when an edge&apos;s copy expires (its <b>TTL</b>). Watch the origin load drop.
      </>
    ),
    preset: { cdn: true, ratePerRegion: 4, ttlSec: 30, personal: 0, originDown: false },
  },
  {
    title: "Personal pages still go home",
    caption: (
      <>
        Your shopping cart or news feed is different for every user, so edges can&apos;t reuse it. Those requests (purple)
        pass through the edge to the origin. CDNs speed up <b>shared</b> files most.
      </>
    ),
    preset: { cdn: true, ratePerRegion: 2, ttlSec: 30, personal: 0.4, originDown: false },
  },
  {
    title: "The origin goes down",
    caption: (
      <>
        The origin crashes. Files the edges already hold keep being served; only <b>misses</b> and personal pages fail
        (red). Without a CDN, every request would fail.
      </>
    ),
    preset: { cdn: true, ratePerRegion: 2, ttlSec: 30, personal: 0.2, originDown: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Turn the CDN off and on and compare Sydney with New York. Then try a short TTL: what happens to the origin
        load and to the average time?
      </>
    ),
    preset: { cdn: false, ratePerRegion: 2, ttlSec: 30, personal: 0, originDown: false },
  },
];

function color(r: CdnReq) {
  const back = r.legs[r.leg].back;
  if (!back) return "#2f6fea";
  if (r.failed) return "#d64545";
  if (r.kind === "personal") return "#7a4fd1";
  return r.kind === "hit" ? "#1f9d63" : "#c2389a";
}

const ms = (v: number) => (v ? `${Math.round(v)} ms` : "–");

export default function CdnScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<CdnParams>(STEPS[0].preset);
  const [sim, setSim] = useState<CdnState>(() => initialCdn());
  const paramsRef = useRef(params);
  paramsRef.current = params;

  useTicker((dt) => setSim((s) => tickCdn(s, paramsRef.current, dt)));

  const goTo = (i: number) => {
    const next = Math.max(0, Math.min(STEPS.length - 1, i));
    setStep(next);
    setParams(STEPS[next].preset);
    // the outage step starts after the edges have been busy for a while, so they hold copies
    setSim(initialCdn(STEPS[next].preset.originDown));
  };
  const set = <K extends keyof CdnParams>(k: K, v: CdnParams[K]) => setParams((p) => ({ ...p, [k]: v }));

  const st = cdnStats(sim);

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Users in five cities loading files from one origin server, directly or through nearby CDN edge servers">
          {/* wires */}
          <g fill="none" strokeWidth={2.5}>
            {REGIONS.map((r) =>
              params.cdn ? (
                <g key={r.name}>
                  <path d={`M${r.user.x} ${r.user.y} L${r.edge.x} ${r.edge.y}`} stroke="#cfe8da" strokeWidth={3} />
                  <path d={`M${r.edge.x} ${r.edge.y} L${ORIGIN.x} ${ORIGIN.y}`} stroke="#ebe5da" strokeDasharray="5 6" />
                </g>
              ) : (
                <path key={r.name} d={`M${r.user.x} ${r.user.y} L${ORIGIN.x} ${ORIGIN.y}`} stroke="#e3dccf" />
              ),
            )}
          </g>

          {/* origin */}
          <g transform={`translate(${ORIGIN.x} ${ORIGIN.y})`}>
            <rect x={-46} y={-30} width={92} height={60} rx={12} fill={params.originDown ? "#ebe6dd" : "#dfe9ff"} stroke={params.originDown ? "#9a948a" : "#2f6fea"} strokeWidth={2.5} />
            <text y={-6} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#1f2430">
              Origin
            </text>
            <text y={12} textAnchor="middle" fontSize={10.5} fill="#5b6272">
              {params.originDown ? "down" : "Virginia"}
            </text>
            <text y={-40} textAnchor="middle" fontSize={11} fill="#5b6272" fontFamily="var(--font-geist-mono)">
              {st.originLoad.toFixed(1)} req/s
            </text>
          </g>

          {/* regions */}
          {REGIONS.map((r, i) => {
            const cache = sim.edges[i];
            const fresh = [...cache.values()].filter((at) => sim.t - at <= params.ttlSec * 1000).length;
            const lat = st.byRegion[i];
            return (
              <g key={r.name}>
                {params.cdn && (
                  <g transform={`translate(${r.edge.x} ${r.edge.y})`}>
                    <rect x={-22} y={-16} width={44} height={32} rx={9} fill="#e9f7f0" stroke="#1f9d63" strokeWidth={2} />
                    {Array.from({ length: FILES }).map((_, f) => {
                      const at = cache.get(f);
                      const on = at !== undefined && sim.t - at <= params.ttlSec * 1000;
                      return <rect key={f} x={-16 + (f % 3) * 11} y={-10 + Math.floor(f / 3) * 11} width={8} height={8} rx={2} fill={on ? "#1f9d63" : "#fff"} stroke="#9fd3b8" strokeWidth={1} />;
                    })}
                    <title>{`Edge near ${r.name}: ${fresh} of ${FILES} files cached`}</title>
                  </g>
                )}
                <g transform={`translate(${r.user.x} ${r.user.y})`}>
                  <circle cy={-6} r={7} fill="#e6eeff" stroke="#2f6fea" strokeWidth={2} />
                  <path d="M-11 12 q11 -14 22 0" fill="#e6eeff" stroke="#2f6fea" strokeWidth={2} />
                  <text y={30} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
                    {r.name}
                  </text>
                  <text y={45} textAnchor="middle" fontSize={11.5} fontWeight={700} fill={lat > 150 ? "#a86400" : lat ? "#1a7f50" : "#5b6272"} fontFamily="var(--font-geist-mono)">
                    {ms(lat)}
                  </text>
                </g>
              </g>
            );
          })}

          {/* requests */}
          {sim.reqs.map((r) => {
            const leg = r.legs[r.leg];
            const p = leg.from === leg.to ? leg.from : along([leg.from, leg.to], Math.min(1, (sim.t - r.legStart) / legDur(leg)));
            return <circle key={r.id} cx={p.x} cy={p.y} r={4.5} fill={color(r)} stroke="#fff" strokeWidth={1.5} />;
          })}

          {/* legend */}
          <g fontSize={11} fill="#5b6272" transform="translate(40 410)">
            {[
              ["#2f6fea", "asking"],
              ["#1f9d63", "from edge"],
              ["#c2389a", "from origin"],
              ["#7a4fd1", "personal"],
              ["#d64545", "failed"],
            ].map(([c, label], i) => (
              <g key={label} transform={`translate(${[0, 70, 150, 235, 305][i]} 0)`}>
                <circle cx={5} cy={-4} r={5} fill={c} />
                <text x={14} y={0}>
                  {label}
                </text>
              </g>
            ))}
          </g>
        </svg>
      }
      settings={
        <>
          <Toggle label="Use a CDN" checked={params.cdn} onChange={(v) => set("cdn", v)} />
          <Slider label="Requests per city" value={params.ratePerRegion} min={0.5} max={6} step={0.5} format={(v) => `${v}/s`} onChange={(v) => set("ratePerRegion", v)} />
          <Slider label="Edge TTL" value={params.ttlSec} min={2} max={60} format={(v) => `${v} s`} onChange={(v) => set("ttlSec", v)} />
          <Slider label="Personal pages" value={params.personal} min={0} max={1} step={0.1} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => set("personal", v)} />
          <Toggle label="Origin is down" checked={params.originDown} onChange={(v) => set("originDown", v)} />
        </>
      }
      metrics={
        <div className="space-y-2">
          <Sparkline label="Average load time (real)" values={sim.history.map((h) => h.avg)} format={(v) => `${Math.round(v)} ms`} />
          <Sparkline label="Requests reaching the origin" values={sim.history.map((h) => h.originLoad)} format={(v) => `${v.toFixed(1)}/s`} />
          <div className="grid grid-cols-2 gap-2">
            <Metric label="Average load time" value={ms(st.avg)} tone={st.avg > 150 ? "warn" : st.avg ? "good" : undefined} />
            <Metric label="Edge hit rate" value={params.cdn ? `${Math.round(st.hitRate * 100)}%` : "no CDN"} />
            <Metric label="Origin load" value={`${st.originLoad.toFixed(1)}/s`} />
            <Metric label="Failed (last 6 s)" value={String(st.failedRecent)} tone={st.failedRecent ? "bad" : undefined} />
          </div>
        </div>
      }
    />
  );
}
