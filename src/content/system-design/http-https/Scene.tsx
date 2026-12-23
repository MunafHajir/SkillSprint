"use client";

import { useCallback, useState } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import type { Flight, Pt } from "@/components/scene/path";
import { Flights, Laptop, Lock, NameServer, PACKET_COLORS, Snooper } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Cert = "valid" | "expired" | "wrong-name";
type Params = { https: boolean; tamper: boolean; cert: Cert };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "An HTTP request is just text",
    caption: (
      <>
        You send money in your bank&apos;s web app. The browser sends an HTTP <b>request</b>: a <b>method</b> (POST), a{" "}
        <b>path</b> (/transfer), <b>headers</b> (like your session cookie) and a <b>body</b>. The server replies with a{" "}
        <b>status</b> like <code>200 OK</code>. All of it is plain, readable text.
      </>
    ),
    preset: { https: false, tamper: false, cert: "valid" },
  },
  {
    title: "Anyone on the path can read it",
    caption: (
      <>
        The packets pass through routers, Wi-Fi hotspots and networks you don&apos;t control. With plain <b>http</b>,
        anyone there can <b className="text-bad">read everything</b>, including your session cookie, which is as good as
        your password.
      </>
    ),
    preset: { https: false, tamper: false, cert: "valid" },
  },
  {
    title: "…and change it",
    caption: (
      <>
        Worse, they can <b className="text-bad">change</b> it on the way. The snooper rewrites <code>to=bob</code> into{" "}
        <code>to=eve</code>. The server has <b>no way to tell</b>: the money goes to the wrong person.
      </>
    ),
    preset: { https: false, tamper: true, cert: "valid" },
  },
  {
    title: "HTTPS: a handshake first",
    caption: (
      <>
        With <b>https</b>, browser and server first do a <b>TLS handshake</b>. The server sends its <b>certificate</b>,
        which proves it really is <code>bank.example</code>. They agree on secret keys, and only then does the request go
        out, <b>encrypted</b>.
      </>
    ),
    preset: { https: true, tamper: false, cert: "valid" },
  },
  {
    title: "Encrypted and tamper-proof",
    caption: (
      <>
        Now the snooper sees only <b className="text-good">scrambled bytes</b> (plus the site&apos;s name). If they change
        any byte, the server&apos;s integrity check fails and it <b>rejects the message</b>. Tampering is detected instead
        of silently working.
      </>
    ),
    preset: { https: true, tamper: true, cert: "valid" },
  },
  {
    title: "Certificates prove identity",
    caption: (
      <>
        Encryption is useless if you&apos;re talking to an impostor. If the certificate is <b>expired</b> or issued for a{" "}
        <b>different name</b>, the browser <b className="text-bad">stops</b> before sending anything and shows a
        &quot;not secure&quot; warning.
      </>
    ),
    preset: { https: true, tamper: false, cert: "expired" },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Use the settings below. Turn tampering on with and without HTTPS. Try a certificate for the wrong name. What does
        the snooper learn in each case?
      </>
    ),
    preset: { https: true, tamper: false, cert: "valid" },
  },
];

const W = 800;
const H = 420;
const LAPTOP = { x: 90, y: 214 };
const SERVER = { x: 712, y: 206 };
const MID_X = 400;
const OUT: Pt[] = [
  { x: 138, y: 196 },
  { x: 668, y: 196 },
];
const BACK: Pt[] = [
  { x: 668, y: 220 },
  { x: 138, y: 220 },
];
const HALF = 1000;
const RED = PACKET_COLORS.fail;

type Tone = "reads" | "blind" | "idle";
type Ev =
  | { at: number; kind: "snoop"; text: string; tone: Tone }
  | { at: number; kind: "laptop"; text: string; tone: "ok" | "fail" | "wait" }
  | { at: number; kind: "lock" }
  | { at: number; kind: "outcome"; text: string; good: boolean };
type Run = { total: number; flights: Flight[]; events: Ev[] };

function buildRun(p: Params): Run {
  const flights: Flight[] = [];
  const events: Ev[] = [];
  let t = 300;
  /** One message across the wire, split at the snooper so it can be changed on the way. Returns when it passes the snooper. */
  const leg = (dir: "out" | "back", label: string, color: string, after?: { label: string; color: string }) => {
    const path = dir === "out" ? OUT : BACK;
    const mid = { x: MID_X, y: path[0].y };
    flights.push({ id: `${t}a`, start: t, dur: HALF, path: [path[0], mid], label, color, linear: true });
    flights.push({ id: `${t}b`, start: t + HALF, dur: HALF, path: [mid, path[1]], label: after?.label ?? label, color: after?.color ?? color, linear: true });
    const midAt = t + HALF;
    t += 2 * HALF;
    return midAt;
  };
  const q = PACKET_COLORS.request;
  const a = PACKET_COLORS.response;

  if (!p.https) {
    const m = leg("out", "POST /transfer", q, p.tamper ? { label: "POST /transfer (changed!)", color: RED } : undefined);
    events.push({ at: m, kind: "snoop", text: "session=abc123  to=bob&amount=10", tone: "reads" });
    if (p.tamper) events.push({ at: m + 350, kind: "snoop", text: "✎ to=bob → to=eve", tone: "reads" });
    t += 500;
    events.push(
      p.tamper
        ? { at: t, kind: "outcome", text: "Server: sent $10 to eve. It had no way to tell.", good: false }
        : { at: t, kind: "outcome", text: "Server: sent $10 to bob ✓", good: true },
    );
    const m2 = leg("back", "200 OK", a);
    events.push({ at: m2, kind: "snoop", text: "200 OK  balance: $990", tone: "reads" });
    events.push({ at: t, kind: "laptop", text: "200 OK", tone: "ok" });
    return { total: t, flights, events };
  }

  // TLS handshake
  const h = leg("out", "🔑 Hello", q);
  events.push({ at: h, kind: "snoop", text: "a connection to bank.example", tone: "blind" });
  leg("back", "🔑 Hello + 📜 certificate", a);
  events.push({ at: t, kind: "laptop", text: "checking certificate…", tone: "wait" });
  t += 900;
  if (p.cert !== "valid") {
    events.push({ at: t, kind: "laptop", text: p.cert === "expired" ? "certificate expired!" : "cert is for another site!", tone: "fail" });
    events.push({ at: t, kind: "outcome", text: "Browser: ⚠ Not secure. Stopped before sending anything.", good: false });
    return { total: t + 400, flights, events };
  }
  events.push({ at: t, kind: "laptop", text: "certificate OK", tone: "ok" });
  events.push({ at: t, kind: "lock" });
  t += 300;

  const m = leg("out", "🔒 ••••••••", q, p.tamper ? { label: "🔒 ••••••••", color: RED } : undefined);
  events.push({ at: m, kind: "snoop", text: "x9#Lq$2@k!f7…", tone: "blind" });
  if (p.tamper) {
    events.push({ at: m + 350, kind: "snoop", text: "✎ flipped some bytes…", tone: "blind" });
    t += 500;
    events.push({ at: t, kind: "outcome", text: "Server: integrity check failed. Rejected ✓", good: true });
    events.push({ at: t + 200, kind: "laptop", text: "connection closed", tone: "fail" });
    return { total: t + 400, flights, events };
  }
  t += 500;
  events.push({ at: t, kind: "outcome", text: "Server: sent $10 to bob ✓", good: true });
  const m2 = leg("back", "🔒 ••••••", a);
  events.push({ at: m2, kind: "snoop", text: "k2@#v9…", tone: "blind" });
  events.push({ at: t, kind: "laptop", text: "200 OK", tone: "ok" });
  return { total: t, flights, events };
}

function latest<K extends Ev["kind"]>(events: Ev[], kind: K, t: number) {
  let found: Extract<Ev, { kind: K }> | undefined;
  for (const e of events) if (e.kind === kind && e.at <= t) found = e as Extract<Ev, { kind: K }>;
  return found;
}

const REQUEST_TEXT = ["POST /transfer HTTP/1.1", "Host: bank.example", "Cookie: session=abc123", "", "to=bob&amount=10"];

export default function HttpHttpsScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 2800);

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

  const snoop = latest(run.events, "snoop", t);
  const laptop = latest(run.events, "laptop", t);
  const locked = !!latest(run.events, "lock", t);
  const outcome = latest(run.events, "outcome", t);

  const blocked = params.https && params.cert !== "valid";
  // the handshake reveals the server name even when the browser then refuses the certificate
  const snooperLearns = params.https ? "only the site name" : "everything";
  const connection = !params.https ? "not encrypted" : blocked ? "blocked" : "encrypted";
  const tampering = !params.tamper ? "–" : blocked ? "–" : params.https ? "detected" : "undetected!";

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="A bank transfer request crossing a network with a snooper on it, over HTTP or HTTPS">
          {/* the request, as text */}
          <g transform="translate(250 14)">
            <rect width={300} height={112} rx={12} fill="#1f2430" />
            <text x={14} y={22} fontSize={10.5} fontWeight={800} fill="#9fb4e0">
              {params.https ? "WHAT YOUR BROWSER SENDS (INSIDE TLS)" : "WHAT YOUR BROWSER SENDS"}
            </text>
            {REQUEST_TEXT.map((line, i) => (
              <text key={i} x={14} y={42 + i * 15} fontSize={11.5} fontFamily="var(--font-geist-mono)" fill={i === 0 ? "#ffd479" : "#f4f1ea"}>
                {line}
              </text>
            ))}
          </g>

          {/* the wire */}
          <line x1={OUT[0].x} y1={208} x2={OUT[1].x} y2={208} stroke={locked ? "#bfe5d0" : "#e7e1d7"} strokeWidth={40} strokeLinecap="round" />
          {locked && <Lock x={262} y={208} />}
          {locked && <Lock x={540} y={208} />}
          <line x1={MID_X} y1={228} x2={MID_X} y2={286} stroke="#3a3f4c" strokeWidth={2} strokeDasharray="3 4" />

          <Laptop x={LAPTOP.x} y={LAPTOP.y} label={params.https ? "https://bank.example" : "http://bank.example"} status={laptop ? { text: laptop.text, tone: laptop.tone } : undefined} />
          <NameServer x={SERVER.x} y={SERVER.y} role="bank" label="bank.example" />

          <Snooper x={MID_X} y={318} sees={snoop?.text} tone={snoop?.tone ?? "idle"} />

          <Flights flights={run.flights} t={t} />

          {outcome && (
            <g transform={`translate(${W / 2} ${H - 26})`}>
              <rect x={-230} y={-17} width={460} height={30} rx={15} fill={outcome.good ? "#e3f6ec" : "#fde8e8"} stroke={outcome.good ? "#1f9d63" : "#d64545"} strokeWidth={1.5} />
              <text y={3} textAnchor="middle" fontSize={12.5} fontWeight={800} fill={outcome.good ? "#1f9d63" : "#d64545"}>
                {outcome.text}
              </text>
            </g>
          )}
        </svg>
      }
      settings={
        <>
          <Toggle label="HTTPS (TLS)" checked={params.https} onChange={(v) => set("https", v)} />
          <Toggle label="Snooper changes the request" checked={params.tamper} onChange={(v) => set("tamper", v)} />
          <Choice
            label="Server's certificate"
            value={params.cert}
            disabled={!params.https}
            options={[
              { value: "valid", label: "valid" },
              { value: "expired", label: "expired" },
              { value: "wrong-name", label: "for another site" },
            ]}
            onChange={(v) => set("cert", v)}
          />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="Snooper can read" value={snooperLearns} tone={!params.https ? "bad" : "good"} />
          <Metric label="Connection" value={connection} tone={connection === "encrypted" ? "good" : "bad"} />
          <Metric label="Tampering" value={tampering} tone={tampering === "undetected!" ? "bad" : tampering === "detected" ? "good" : undefined} />
          <Metric label="Extra setup" value={params.https ? "+1 round trip" : "none"} />
        </div>
      }
    />
  );
}
