"use client";

import { useCallback, useState } from "react";
import { Choice, Metric } from "@/components/scene/Controls";
import type { Flight, Pt } from "@/components/scene/path";
import { Flights, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Style = "rest" | "bff" | "graphql" | "grpc";
type Net = 120 | 40 | 1;
type Params = { style: Style; rtt: Net };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "REST: one URL per resource",
    caption: (
      <>
        Snip&apos;s app opens Mo&apos;s profile. With a REST API it asks for <b>resources</b>: <code>/users/7</code>, then{" "}
        <code>/users/7/photos</code>, then the likes for each photo. Watch the phone fill in piece by piece.
      </>
    ),
    preset: { style: "rest", rtt: 40 },
  },
  {
    title: "Round trips hurt on a phone",
    caption: (
      <>
        Same screen on a mobile network: every round trip costs about <b>120 ms</b>. Three waves of requests, one after
        another, means the screen takes far longer even though the server is fast. And <code>/users/7</code> sent every
        field of the user, most of them unused: <b>over-fetching</b>.
      </>
    ),
    preset: { style: "rest", rtt: 120 },
  },
  {
    title: "An endpoint for the screen",
    caption: (
      <>
        A common fix: a <b>backend for frontend</b> endpoint, <code>/profile-screen/7</code>, that gathers everything on
        the server side (where calls between services take about 1 ms) and returns just what this screen needs, in{" "}
        <b>one round trip</b>.
      </>
    ),
    preset: { style: "bff", rtt: 120 },
  },
  {
    title: "GraphQL: ask for exactly this",
    caption: (
      <>
        With <b>GraphQL</b>, the app sends one query describing the exact shape it wants: name, avatar, last 3 photos with
        likes. One round trip, no unused fields, and no new endpoint every time a screen changes.
      </>
    ),
    preset: { style: "graphql", rtt: 120 },
  },
  {
    title: "gRPC: between services",
    caption: (
      <>
        Inside the data centre, Snip&apos;s <b>feed service</b> needs the same profile. It calls{" "}
        <code>GetProfile(7)</code> over <b>gRPC</b>: a typed function call with a compact binary message, a fraction of
        the JSON size. Round trips here take about a millisecond.
      </>
    ),
    preset: { style: "grpc", rtt: 1 },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Try each style on each network. Where does the number of round trips matter most? Where do bytes matter more?
      </>
    ),
    preset: { style: "rest", rtt: 120 },
  },
];

const W = 800;
const H = 420;
const CLIENT: Pt = { x: 96, y: 210 };
const API: Pt = { x: 380, y: 210 };
const SERVICES = [
  { name: "Users", y: 92 },
  { name: "Photos", y: 210 },
  { name: "Likes", y: 328 },
];
const SVC_X = 650;
const WAVE = 1500; // animation length of one client round trip
const INNER = 420; // animation length of one internal hop

type Wave = { labels: string[]; services: number[][]; reply: string[]; fills: ("profile" | "photos" | "likes")[]; kb: number };

const PLAN: Record<Style, Wave[]> = {
  rest: [
    { labels: ["GET /users/7"], services: [[0]], reply: ["user: 1.8 KB"], fills: ["profile"], kb: 1.8 },
    { labels: ["GET /users/7/photos"], services: [[1]], reply: ["20 photos: 3.6 KB"], fills: ["photos"], kb: 3.6 },
    { labels: ["GET /photos/41/likes", "…/42/likes", "…/43/likes"], services: [[2], [2], [2]], reply: ["0.2 KB", "0.2 KB", "0.2 KB"], fills: ["likes"], kb: 0.6 },
  ],
  bff: [{ labels: ["GET /profile-screen/7"], services: [[0, 1, 2]], reply: ["screen data: 1.1 KB"], fills: ["profile", "photos", "likes"], kb: 1.1 }],
  graphql: [{ labels: ["POST /graphql { user { name avatar photos(last:3) { url likes } } }"], services: [[0, 1, 2]], reply: ["exactly that: 0.8 KB"], fills: ["profile", "photos", "likes"], kb: 0.8 }],
  grpc: [{ labels: ["GetProfile(7)"], services: [[0, 1, 2]], reply: ["binary: 0.3 KB"], fills: ["profile", "photos", "likes"], kb: 0.3 }],
};

type Run = { total: number; flights: Flight[]; fillAt: Record<string, number>; waves: number; requests: number; kb: number };

function buildRun(p: Params): Run {
  const flights: Flight[] = [];
  const fillAt: Record<string, number> = { profile: Infinity, photos: Infinity, likes: Infinity };
  let t = 300;
  let k = 0;
  let requests = 0;
  let kb = 0;
  const plan = PLAN[p.style];
  for (const w of plan) {
    const lanes = w.labels.length;
    const half = WAVE / 2;
    w.labels.forEach((label, i) => {
      const dy = (i - (lanes - 1) / 2) * 26;
      requests++;
      flights.push({ id: `q${k++}`, start: t + i * 80, dur: half - 160, path: [{ x: CLIENT.x + 62, y: CLIENT.y - 14 + dy }, { x: API.x - 66, y: API.y - 14 + dy }], label: label.length > 34 ? label.slice(0, 32) + "…" : label, color: PACKET_COLORS.request });
    });
    // internal calls (fast, so they get a short slot)
    let inner = t + half - 80;
    const svcs = [...new Set(w.services.flat())];
    svcs.forEach((s, i) => {
      flights.push({ id: `i${k++}`, start: inner + i * 60, dur: INNER, path: [{ x: API.x + 66, y: API.y - 8 }, { x: SVC_X - 56, y: SERVICES[s].y - 8 }], label: SERVICES[s].name.toLowerCase(), color: "#c2389a" });
      flights.push({ id: `j${k++}`, start: inner + i * 60 + INNER, dur: INNER, path: [{ x: SVC_X - 56, y: SERVICES[s].y + 8 }, { x: API.x + 66, y: API.y + 8 }], label: "✓", color: "#c2389a" });
    });
    inner += INNER * 2 + svcs.length * 60;
    w.reply.forEach((label, i) => {
      const dy = (i - (lanes - 1) / 2) * 26;
      flights.push({ id: `r${k++}`, start: inner + i * 80, dur: half - 160, path: [{ x: API.x - 66, y: API.y + 14 + dy }, { x: CLIENT.x + 62, y: CLIENT.y + 14 + dy }], label, color: PACKET_COLORS.response });
    });
    const arrive = inner + half - 160 + (lanes - 1) * 80;
    w.fills.forEach((f) => (fillAt[f] = arrive));
    kb += w.kb;
    t = arrive + 200;
  }
  return { total: t + 1600, flights, fillAt, waves: plan.length, requests, kb };
}

function Phone({ t, fillAt, label }: { t: number; fillAt: Record<string, number>; label: string }) {
  const has = (k: string) => t >= fillAt[k];
  return (
    <g transform={`translate(${CLIENT.x} ${CLIENT.y})`}>
      <rect x={-58} y={-110} width={116} height={220} rx={18} fill="#1f2430" />
      <rect x={-50} y={-98} width={100} height={196} rx={10} fill="#fff" />
      {/* profile header */}
      <circle cx={-26} cy={-70} r={14} fill={has("profile") ? "#fbe8f3" : "#efeae1"} stroke={has("profile") ? "#c2389a" : "none"} strokeWidth={2} />
      <rect x={-6} y={-78} width={has("profile") ? 44 : 44} height={8} rx={4} fill={has("profile") ? "#1f2430" : "#efeae1"} />
      <rect x={-6} y={-64} width={30} height={6} rx={3} fill={has("profile") ? "#8a8f9c" : "#efeae1"} />
      {/* photos */}
      {[0, 1, 2].map((i) => (
        <g key={i} transform={`translate(-42 ${-40 + i * 44})`}>
          <rect width={52} height={36} rx={6} fill={has("photos") ? ["#e6eeff", "#fff1d6", "#e6f6ef"][i] : "#efeae1"} />
          <text x={62} y={22} fontSize={11} fontWeight={800} fill={has("likes") ? "#d64545" : "#c9c4bb"}>
            {has("likes") ? `♥ ${[12, 40, 7][i]}` : "♥ …"}
          </text>
        </g>
      ))}
      <text x={0} y={130} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
        {label}
      </text>
    </g>
  );
}

export default function ApiStylesScene() {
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

  const internalMs = 3; // a few ms of service calls inside the data centre
  const totalMs = run.waves * params.rtt + internalMs * run.waves;
  const grpc = params.style === "grpc";

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="An app fetching a profile screen through different API styles">
          <line x1={CLIENT.x + 62} y1={CLIENT.y} x2={API.x - 66} y2={API.y} stroke="#e7e1d7" strokeWidth={3} strokeDasharray="4 6" />
          <text x={20} y={H - 16} fontSize={11.5} fontWeight={700} fill="#5b6272">
            {params.rtt === 1 ? "inside the data centre: ~1 ms" : params.rtt === 40 ? "home wi-fi: ~40 ms per round trip" : "mobile network: ~120 ms per round trip"}
          </text>
          {SERVICES.map((s) => (
            <line key={s.name} x1={API.x + 66} y1={API.y} x2={SVC_X - 56} y2={s.y} stroke="#f0d3e6" strokeWidth={3} strokeDasharray="4 6" />
          ))}

          {grpc ? (
            <g transform={`translate(${CLIENT.x} ${CLIENT.y})`}>
              <rect x={-58} y={-46} width={116} height={92} rx={16} fill="#f3f6ff" stroke="#2f6fea" strokeWidth={2.5} />
              <text x={0} y={-10} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
                Feed service
              </text>
              <text x={0} y={10} textAnchor="middle" fontSize={10.5} fill="#5b6272">
                another Snip service
              </text>
              <text x={0} y={28} textAnchor="middle" fontSize={11} fontWeight={800} fill={t >= run.fillAt.profile ? "#17784b" : "#8a8f9c"}>
                {t >= run.fillAt.profile ? "profile ✓" : "waiting…"}
              </text>
            </g>
          ) : (
            <Phone t={t} fillAt={run.fillAt} label="Snip app" />
          )}

          <g transform={`translate(${API.x} ${API.y})`}>
            <rect x={-66} y={-54} width={132} height={108} rx={16} fill="#fbe8f3" stroke="#c2389a" strokeWidth={2.5} />
            <text x={0} y={-22} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
              {grpc ? "Profile service" : params.style === "graphql" ? "GraphQL server" : params.style === "bff" ? "BFF endpoint" : "REST API"}
            </text>
            <text x={0} y={0} textAnchor="middle" fontSize={10.5} fill="#5b6272" fontFamily="var(--font-geist-mono)">
              {grpc ? "rpc GetProfile" : params.style === "graphql" ? "POST /graphql" : params.style === "bff" ? "/profile-screen/:id" : "/users, /photos…"}
            </text>
            <text x={0} y={20} textAnchor="middle" fontSize={10.5} fill="#5b6272">
              {grpc ? "protobuf over HTTP/2" : "JSON over HTTP"}
            </text>
          </g>

          {SERVICES.map((s) => (
            <g key={s.name} transform={`translate(${SVC_X} ${s.y})`}>
              <rect x={-56} y={-26} width={112} height={52} rx={12} fill="#fff" stroke="#d9d1c3" strokeWidth={2} />
              <text x={0} y={4} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
                {s.name} data
              </text>
            </g>
          ))}
          <text x={SVC_X} y={H - 16} textAnchor="middle" fontSize={11} fill="#8a8f9c">
            inside the data centre (~1 ms hops)
          </text>

          <Flights flights={run.flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Choice
            label="API style"
            value={params.style}
            options={[
              { value: "rest", label: "REST" },
              { value: "bff", label: "REST + screen endpoint" },
              { value: "graphql", label: "GraphQL" },
              { value: "grpc", label: "gRPC (service to service)" },
            ]}
            onChange={(v) => set("style", v)}
          />
          <Choice
            label="Network"
            value={params.rtt}
            options={[
              { value: 120, label: "Mobile 120 ms" },
              { value: 40, label: "Wi-fi 40 ms" },
              { value: 1, label: "Data centre 1 ms" },
            ]}
            onChange={(v) => set("rtt", v)}
          />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Requests sent" value={String(run.requests)} tone={run.requests > 1 ? "warn" : "good"} />
          <Metric label="Round trips in a row" value={String(run.waves)} tone={run.waves > 1 ? "warn" : "good"} />
          <Metric label="Data downloaded" value={`${run.kb.toFixed(1)} KB`} tone={run.kb > 3 ? "warn" : "good"} />
          <Metric label="Time on this network" value={`~${totalMs} ms`} tone={totalMs > 200 ? "bad" : totalMs > 80 ? "warn" : "good"} />
        </div>
      }
    />
  );
}
