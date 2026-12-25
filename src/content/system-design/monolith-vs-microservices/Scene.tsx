"use client";

import { useCallback, useState } from "react";
import { Choice, Metric } from "@/components/scene/Controls";
import type { Flight, Pt } from "@/components/scene/path";
import { Flights, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Arch = "mono" | "micro";
type Event = "feed" | "deploy" | "crash" | "spike";
type Params = { arch: Arch; event: Event };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "One app, one deploy",
    caption: (
      <>
        Snip is a <b>monolith</b>: users, photos, feed and payments are modules inside <b>one program</b> with one
        database. Loading the feed is a few <b>function calls</b> inside the same process: fast and simple.
      </>
    ),
    preset: { arch: "mono", event: "feed" },
  },
  {
    title: "Deploy a small change",
    caption: (
      <>
        The payments team fixes a one-line bug. In a monolith, the <b>whole app</b> is rebuilt, retested and redeployed.
        Every module restarts, and every team waits for the same release train.
      </>
    ),
    preset: { arch: "mono", event: "deploy" },
  },
  {
    title: "One bug takes everything down",
    caption: (
      <>
        The photos module has a <b>memory leak</b>. It eats the process&apos;s memory until the whole program crashes:{" "}
        <b>users, feed and payments go down too</b>, even though their code is fine.
      </>
    ),
    preset: { arch: "mono", event: "crash" },
  },
  {
    title: "Split into services",
    caption: (
      <>
        Now each module is its own <b>service</b> with its own database, behind a gateway. Loading the feed means the feed
        service calls users and photos <b>over the network</b>: more hops, a bit more time, and more things that can fail.
      </>
    ),
    preset: { arch: "micro", event: "feed" },
  },
  {
    title: "Fail and deploy independently",
    caption: (
      <>
        The same memory leak now crashes <b>only the photo service</b>. The feed shows &quot;photos unavailable&quot;,
        while users and payments carry on. And the payments fix ships by redeploying <b>just payments</b>.
      </>
    ),
    preset: { arch: "micro", event: "crash" },
  },
  {
    title: "Scale just what's busy",
    caption: (
      <>
        A traffic spike hits the feed. With services, you run <b>3 copies of the feed</b> only. The monolith would need 3
        copies of <b>everything</b> (compare by switching the architecture).
      </>
    ),
    preset: { arch: "micro", event: "spike" },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Try every event in both architectures. Count network calls, parts restarted and features lost. Which would you pick
        for a 5-person startup? For 300 engineers?
      </>
    ),
    preset: { arch: "mono", event: "spike" },
  },
];

const W = 800;
const H = 420;
const USER: Pt = { x: 62, y: 210 };
const MODULES = ["Users", "Photos", "Feed", "Payments"] as const;
type Mod = (typeof MODULES)[number];
const MICRO_ORDER: Mod[] = ["Users", "Feed", "Photos", "Payments"];
const MONO = { x: 200, y: 66, w: 330, h: 288 };
const tile = (i: number) => ({ x: MONO.x + 20 + (i % 2) * 152, y: MONO.y + 44 + Math.floor(i / 2) * 116, w: 138, h: 100 });
const MONO_DB: Pt = { x: 680, y: 210 };
const GATE: Pt = { x: 200, y: 210 };
const SVC_X = 440;
const svcY = (i: number) => 64 + i * 97;
const SVC_W = 150;
const SVC_H = 70;

type Run = { total: number; flights: Flight[]; calls: number };

function buildRun(p: Params): Run {
  const flights: Flight[] = [];
  let k = 0;
  const fly = (start: number, dur: number, path: Pt[], label: string, color: string) => flights.push({ id: String(k++), start, dur, path, label, color });
  const req = PACKET_COLORS.request;
  const ok = PACKET_COLORS.response;
  let calls = 0;

  if (p.event !== "feed" && p.event !== "crash") return { total: 4200, flights, calls: 0 };

  const feedT = tile(2);
  if (p.arch === "mono") {
    fly(300, 600, [{ x: USER.x + 30, y: USER.y - 8 }, { x: feedT.x, y: feedT.y + 40 }], "GET /feed", req);
    const fail = p.event === "crash";
    if (!fail) {
      // in-process function calls: quick, no network
      const usersT = tile(0);
      const photosT = tile(1);
      fly(950, 300, [{ x: feedT.x + 69, y: feedT.y }, { x: usersT.x + 69, y: usersT.y + usersT.h }], "users()", "#c2389a");
      fly(1300, 300, [{ x: feedT.x + 100, y: feedT.y }, { x: photosT.x + 40, y: photosT.y + photosT.h }], "photos()", "#c2389a");
      fly(1650, 500, [{ x: MONO.x + MONO.w, y: MONO_DB.y - 6 }, { x: MONO_DB.x - 50, y: MONO_DB.y - 6 }], "1 query", "#5b6272");
      fly(2200, 500, [{ x: MONO_DB.x - 50, y: MONO_DB.y + 8 }, { x: MONO.x + MONO.w, y: MONO_DB.y + 8 }], "rows", "#5b6272");
      fly(2800, 600, [{ x: feedT.x, y: feedT.y + 56 }, { x: USER.x + 30, y: USER.y + 8 }], "feed ✓", ok);
    }
    return { total: 4200, flights, calls: 0 };
  }

  // microservices: rows are Users, Feed, Photos, Payments so the feed sits between the two it calls
  const U = 0, F = 1, P = 2;
  const at = (i: number): Pt => ({ x: SVC_X - SVC_W / 2, y: svcY(i) });
  fly(300, 500, [{ x: USER.x + 30, y: USER.y - 8 }, { x: GATE.x - 34, y: GATE.y - 8 }], "GET /feed", req);
  fly(850, 500, [{ x: GATE.x + 34, y: GATE.y - 8 }, { x: at(F).x, y: at(F).y - 8 }], "feed", req);
  calls++;
  fly(1400, 500, [{ x: SVC_X - 30, y: svcY(F) - SVC_H / 2 }, { x: SVC_X - 30, y: svcY(U) + SVC_H / 2 }], "GET user", "#c2389a");
  fly(1950, 500, [{ x: SVC_X - 14, y: svcY(U) + SVC_H / 2 }, { x: SVC_X - 14, y: svcY(F) - SVC_H / 2 }], "user ✓", "#c2389a");
  calls++;
  fly(1400, 500, [{ x: SVC_X + 40, y: svcY(F) + SVC_H / 2 }, { x: SVC_X + 40, y: svcY(P) - SVC_H / 2 }], "GET photos", "#c2389a");
  calls++;
  const crashed = p.event === "crash";
  if (crashed) {
    flights.push({ id: String(k++), start: 1400, dur: 500, path: [{ x: SVC_X + 40, y: svcY(F) + SVC_H / 2 }, { x: SVC_X + 40, y: svcY(P) - SVC_H / 2 }], label: "GET photos", color: "#c2389a", lostAt: 0.95 });
    fly(2000, 500, [{ x: SVC_X + 54, y: svcY(P) - SVC_H / 2 }, { x: SVC_X + 54, y: svcY(F) + SVC_H / 2 }], "timeout", PACKET_COLORS.fail);
  } else {
    fly(1950, 500, [{ x: SVC_X + 54, y: svcY(P) - SVC_H / 2 }, { x: SVC_X + 54, y: svcY(F) + SVC_H / 2 }], "photos ✓", "#c2389a");
  }
  fly(2550, 500, [{ x: at(F).x, y: at(F).y + 8 }, { x: GATE.x + 34, y: GATE.y + 8 }], crashed ? "feed (no photos)" : "feed ✓", crashed ? "#c77700" : ok);
  fly(3100, 500, [{ x: GATE.x - 34, y: GATE.y + 8 }, { x: USER.x + 30, y: USER.y + 8 }], crashed ? "partial feed" : "feed ✓", crashed ? "#c77700" : ok);
  return { total: 4200, flights, calls };
}

function Tile({ x, y, w, h, name, state, copies = 1 }: { x: number; y: number; w: number; h: number; name: string; state: "ok" | "down" | "deploy" | "busy"; copies?: number }) {
  const stroke = state === "down" ? "#d64545" : state === "deploy" ? "#c77700" : state === "busy" ? "#c2389a" : "#2f6fea";
  const fill = state === "down" ? "#fdecec" : state === "deploy" ? "url(#deployStripes)" : state === "busy" ? "#fbe8f3" : "#f3f6ff";
  return (
    <g>
      {Array.from({ length: copies - 1 }).map((_, i) => (
        <rect key={i} x={x + (copies - 1 - i) * 7} y={y - (copies - 1 - i) * 7} width={w} height={h} rx={12} fill="#fff" stroke={stroke} strokeWidth={2} opacity={0.7} />
      ))}
      <rect x={x} y={y} width={w} height={h} rx={12} fill={fill} stroke={stroke} strokeWidth={2.5} />
      <text x={x + w / 2} y={y + h / 2 - 2} textAnchor="middle" fontSize={13} fontWeight={800} fill="#1f2430">
        {name}
      </text>
      <text x={x + w / 2} y={y + h / 2 + 16} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={stroke}>
        {state === "down" ? "down ✕" : state === "deploy" ? "redeploying…" : copies > 1 ? `×${copies} copies` : ""}
      </text>
    </g>
  );
}

export default function MonolithScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 800);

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

  const mono = params.arch === "mono";
  const ev = params.event;
  const happening = t > 600 && t < 3800;
  const stateOf = (m: Mod): "ok" | "down" | "deploy" | "busy" => {
    if (ev === "crash" && t > 700) return mono || m === "Photos" ? "down" : "ok";
    if (ev === "deploy" && happening) return mono || m === "Payments" ? "deploy" : "ok";
    if (ev === "spike" && happening) return mono || m === "Feed" ? "busy" : "ok";
    return "ok";
  };
  const copiesOf = (m: Mod) => (ev === "spike" && t > 1000 ? (mono ? 3 : m === "Feed" ? 3 : 1) : 1);
  const affected = MODULES.filter((m) => stateOf(m) !== "ok").length;

  const metricMain =
    ev === "feed"
      ? { label: "Network calls inside Snip", value: String(mono ? 0 : run.calls), tone: mono ? ("good" as const) : ("warn" as const) }
      : ev === "deploy"
        ? { label: "Parts redeployed", value: mono ? "all 4" : "1", tone: mono ? ("warn" as const) : ("good" as const) }
        : ev === "crash"
          ? { label: "Features down", value: mono ? "all 4" : "1 (photos)", tone: mono ? ("bad" as const) : ("warn" as const) }
          : { label: "Module copies to run", value: mono ? "12 (4 × 3)" : "6 (3 feed + 3 others)", tone: mono ? ("warn" as const) : ("good" as const) };

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Snip as one monolith or as separate services">
          <defs>
            <pattern id="deployStripes" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <rect width="10" height="10" fill="#fff8ea" />
              <rect width="4" height="10" fill="#ffe6b8" />
            </pattern>
          </defs>

          <g transform={`translate(${USER.x} ${USER.y})`}>
            <circle cx={0} cy={-10} r={12} fill="#e6eeff" stroke="#2f6fea" strokeWidth={2.5} />
            <path d="M-20 22 q20 -24 40 0" fill="#e6eeff" stroke="#2f6fea" strokeWidth={2.5} />
            <text x={0} y={44} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
              Users
            </text>
          </g>

          {mono ? (
            <g>
              {copiesOf("Feed") > 1 &&
                [2, 1].map((i) => <rect key={i} x={MONO.x + i * 9} y={MONO.y - i * 9} width={MONO.w} height={MONO.h} rx={22} fill="#fff" stroke="#c2389a" strokeWidth={2} opacity={0.6} />)}
              <rect x={MONO.x} y={MONO.y} width={MONO.w} height={MONO.h} rx={22} fill={stateOf("Users") === "down" ? "#fdecec" : "#fffdf8"} stroke={stateOf("Users") === "down" ? "#d64545" : "#1f2430"} strokeWidth={2.5} />
              <text x={MONO.x + 18} y={MONO.y + 28} fontSize={14} fontWeight={800} fill="#1f2430">
                Snip app (one program){copiesOf("Feed") > 1 ? "  ×3" : ""}
              </text>
              {MODULES.map((m, i) => {
                const tl = tile(i);
                return <Tile key={m} {...tl} name={m} state={stateOf(m)} />;
              })}
              <line x1={MONO.x + MONO.w} y1={MONO_DB.y} x2={MONO_DB.x - 50} y2={MONO_DB.y} stroke="#e2dbcf" strokeWidth={3} strokeDasharray="4 6" />
              <g transform={`translate(${MONO_DB.x} ${MONO_DB.y})`}>
                <path d="M-50 -30 v60 a50 12 0 0 0 100 0 v-60" fill="#f1ece3" stroke="#9a948a" strokeWidth={2.5} />
                <ellipse cx={0} cy={-30} rx={50} ry={12} fill="#fff" stroke="#9a948a" strokeWidth={2.5} />
                <text x={0} y={8} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
                  one database
                </text>
              </g>
              {ev === "crash" && t > 700 && (
                <text x={MONO.x + MONO.w / 2} y={MONO.y + MONO.h + 30} textAnchor="middle" fontSize={12.5} fontWeight={800} fill="#d64545">
                  out of memory: the whole process crashed
                </text>
              )}
            </g>
          ) : (
            <g>
              <g transform={`translate(${GATE.x} ${GATE.y})`}>
                <rect x={-34} y={-40} width={68} height={80} rx={14} fill="#fbe8f3" stroke="#c2389a" strokeWidth={2.5} />
                <text x={0} y={4} textAnchor="middle" fontSize={11.5} fontWeight={800} fill="#1f2430">
                  Gateway
                </text>
              </g>
              {MICRO_ORDER.map((m, i) => (
                <g key={m}>
                  <line x1={GATE.x + 34} y1={GATE.y} x2={SVC_X - SVC_W / 2} y2={svcY(i)} stroke="#e2dbcf" strokeWidth={2} strokeDasharray="4 6" />
                  <line x1={SVC_X + SVC_W / 2} y1={svcY(i)} x2={640 - 34} y2={svcY(i)} stroke="#e2dbcf" strokeWidth={2} strokeDasharray="4 6" />
                  <Tile x={SVC_X - SVC_W / 2} y={svcY(i) - SVC_H / 2} w={SVC_W} h={SVC_H} name={`${m} service`} state={stateOf(m)} copies={copiesOf(m)} />
                  <g transform={`translate(${672} ${svcY(i)})`}>
                    <path d="M-34 -18 v36 a34 9 0 0 0 68 0 v-36" fill="#f1ece3" stroke="#9a948a" strokeWidth={2} />
                    <ellipse cx={0} cy={-18} rx={34} ry={9} fill="#fff" stroke="#9a948a" strokeWidth={2} />
                    <text x={0} y={8} textAnchor="middle" fontSize={10} fontWeight={700} fill="#1f2430">
                      own DB
                    </text>
                  </g>
                </g>
              ))}
            </g>
          )}

          <Flights flights={run.flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Choice
            label="Architecture"
            value={params.arch}
            options={[
              { value: "mono", label: "Monolith" },
              { value: "micro", label: "Microservices" },
            ]}
            onChange={(v) => set("arch", v)}
          />
          <Choice
            label="What happens"
            value={params.event}
            options={[
              { value: "feed", label: "Load the feed" },
              { value: "deploy", label: "Deploy a payments fix" },
              { value: "crash", label: "Photos leaks memory" },
              { value: "spike", label: "Feed traffic spike" },
            ]}
            onChange={(v) => set("event", v)}
          />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label={metricMain.label} value={metricMain.value} tone={metricMain.tone} />
          <Metric label="Parts affected right now" value={String(affected)} tone={affected > 1 ? "bad" : affected === 1 ? "warn" : "good"} />
          <Metric label="Feed request time (rough)" value={mono ? "~20 ms" : "~35 ms"} tone={mono ? "good" : "warn"} />
          <Metric label="Things to deploy & monitor" value={mono ? "1 app" : "5 (4 + gateway)"} tone={mono ? "good" : "warn"} />
        </div>
      }
    />
  );
}
