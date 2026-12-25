"use client";

import { useCallback, useState, type ReactNode } from "react";
import { Choice, Metric, Toggle } from "@/components/scene/Controls";
import type { Flight, Pt } from "@/components/scene/path";
import { Flights, Laptop, PACKET_COLORS } from "@/components/scene/pieces";
import { StoryPlayer, type StoryStep } from "@/components/scene/StoryPlayer";
import { useLoopRun } from "@/components/scene/useTicker";

type Store = "disk" | "bucket";
type Upload = "via-app" | "direct";
type Params = { store: Store; upload: Upload; cdn: boolean; zoneDown: boolean };

const STEPS: (StoryStep & { preset: Params })[] = [
  {
    title: "Save it on the server?",
    caption: (
      <>
        Mo uploads an 8 MB photo and server 1 saves it on <b>its own disk</b>. A moment later a friend opens the photo, the
        load balancer picks <b>server 2</b>, and there&apos;s no such file: <b>404</b>. (That&apos;s the stateless-servers
        problem again, this time with files.)
      </>
    ),
    preset: { store: "disk", upload: "via-app", cdn: false, zoneDown: false },
  },
  {
    title: "A bucket for files",
    caption: (
      <>
        Put files in <b>object storage</b> instead: a bucket, with the photo saved under the key{" "}
        <code>photos/mo/7.jpg</code>. The database stores just that key, so any server can find the photo. But the 8 MB
        still travels <b>through server 1</b> on its way to the bucket.
      </>
    ),
    preset: { store: "bucket", upload: "via-app", cdn: false, zoneDown: false },
  },
  {
    title: "Upload straight to the bucket",
    caption: (
      <>
        Better: Mo&apos;s app asks server 1 for permission, and gets back a <b>pre-signed URL</b> (one upload, one key, a
        few minutes). The app uploads the 8 MB <b>directly to the bucket</b>, then tells the server it&apos;s done.
        Server 1 only handled a few tiny requests.
      </>
    ),
    preset: { store: "bucket", upload: "direct", cdn: false, zoneDown: false },
  },
  {
    title: "Thousands of viewers",
    caption: (
      <>
        The photo is popular. Without help, every viewer downloads the full 8 MB from the bucket, far away. Put a{" "}
        <b>CDN</b> in front: the first view fills the edge server&apos;s cache, and the rest are served <b>nearby</b>.
      </>
    ),
    preset: { store: "bucket", upload: "direct", cdn: true, zoneDown: false },
  },
  {
    title: "Never lose a photo",
    caption: (
      <>
        Object storage keeps <b>several copies</b> in separate data centres (zones). One zone goes dark, and the photo is
        still there, served from another copy. Nobody notices.
      </>
    ),
    preset: { store: "bucket", upload: "direct", cdn: false, zoneDown: true },
  },
  {
    title: "Your turn",
    caption: (
      <>
        Count the megabytes passing through the app servers for each upload style. What happens on the server&apos;s disk
        when a zone fails? Where do viewers download from with and without the CDN?
      </>
    ),
    preset: { store: "bucket", upload: "via-app", cdn: false, zoneDown: false },
  },
];

const W = 800;
const H = 420;
const MO: Pt = { x: 84, y: 104 };
const VIEW: Pt = { x: 84, y: 322 };
const APP = [
  { x: 300, y: 78 },
  { x: 300, y: 188 },
];
const DB: Pt = { x: 300, y: 300 };
const CDN: Pt = { x: 470, y: 330 };
const BUCKET = { x: 560, y: 70, w: 210, h: 200 };
const BUCKET_IN: Pt = { x: BUCKET.x, y: BUCKET.y + 90 };
const LEG = 560;
const BIG = 900; // 8 MB takes longer to send
const color = { small: PACKET_COLORS.request, big: "#c77700", ok: PACKET_COLORS.response, fail: PACKET_COLORS.fail, meta: "#c2389a" };

type Run = { total: number; flights: Flight[]; savedAt: number; appMb: number[]; viewOk: boolean; viewResults: { at: number; ok: boolean; from: "bucket" | "edge" | "server" }[] };

function buildRun(p: Params): Run {
  const flights: Flight[] = [];
  let k = 0;
  const fly = (start: number, dur: number, path: Pt[], label: string, c: string) => flights.push({ id: String(k++), start, dur, path, label, color: c });
  const appMb: number[] = [];
  const out = (a: Pt, dx = 52) => ({ x: a.x + dx, y: a.y });
  let t = 300;
  let savedAt: number;

  if (p.store === "disk") {
    fly(t, BIG, [out(MO, 44), { x: APP[0].x - 52, y: APP[0].y }], "8 MB photo", color.big);
    appMb.push(t + BIG);
    t += BIG;
    savedAt = t + 200;
    fly(savedAt + 100, LEG, [{ x: APP[0].x - 52, y: APP[0].y + 14 }, { x: MO.x + 44, y: MO.y + 14 }], "saved ✓", color.ok);
  } else if (p.upload === "via-app") {
    fly(t, BIG, [out(MO, 44), { x: APP[0].x - 52, y: APP[0].y }], "8 MB photo", color.big);
    appMb.push(t + BIG);
    t += BIG;
    fly(t, BIG, [out(APP[0]), { x: BUCKET_IN.x, y: BUCKET_IN.y - 10 }], "8 MB photo", color.big);
    appMb.push(t + BIG);
    t += BIG;
    savedAt = t;
    fly(t, LEG, [{ x: APP[0].x, y: APP[0].y + 30 }, { x: DB.x, y: DB.y - 34 }], "7 → photos/mo/7.jpg", color.meta);
    fly(t + 200, LEG, [{ x: APP[0].x - 52, y: APP[0].y + 14 }, { x: MO.x + 44, y: MO.y + 14 }], "saved ✓", color.ok);
  } else {
    fly(t, LEG, [out(MO, 44), { x: APP[0].x - 52, y: APP[0].y }], "may I upload?", color.small);
    t += LEG + 120;
    fly(t, LEG, [{ x: APP[0].x - 52, y: APP[0].y + 14 }, { x: MO.x + 44, y: MO.y + 14 }], "signed URL ✓", color.ok);
    t += LEG + 120;
    fly(t, BIG + 300, [{ x: MO.x + 44, y: MO.y - 14 }, { x: 440, y: 30 }, { x: BUCKET.x + 20, y: BUCKET.y + 20 }], "8 MB photo", color.big);
    t += BIG + 300;
    savedAt = t;
    fly(t + 100, LEG, [out(MO, 44), { x: APP[0].x - 52, y: APP[0].y }], "done", color.small);
    fly(t + 100 + LEG, LEG, [{ x: APP[0].x, y: APP[0].y + 30 }, { x: DB.x, y: DB.y - 34 }], "7 → photos/mo/7.jpg", color.meta);
  }

  // viewers open the photo
  const viewResults: Run["viewResults"] = [];
  const viewStart = Math.max(savedAt + 1200, 3600);
  for (let i = 0; i < 3; i++) {
    const s = viewStart + i * 900;
    if (p.store === "disk") {
      // the load balancer happens to pick server 2
      fly(s, LEG, [out(VIEW, 44), { x: APP[1].x - 52, y: APP[1].y + 10 }], "GET photo 7", color.small);
      fly(s + LEG + 150, LEG, [{ x: APP[1].x - 52, y: APP[1].y + 24 }, { x: VIEW.x + 44, y: VIEW.y - 8 }], "404 not found", color.fail);
      viewResults.push({ at: s + 2 * LEG + 150, ok: false, from: "server" });
      if (i === 0) break;
      continue;
    }
    if (p.cdn) {
      fly(s, LEG * 0.7, [out(VIEW, 44), { x: CDN.x - 40, y: CDN.y }], "GET photo 7", color.small);
      if (i === 0) {
        fly(s + LEG * 0.7, LEG, [{ x: CDN.x + 30, y: CDN.y - 20 }, { x: BUCKET.x + 40, y: BUCKET.y + BUCKET.h }], "miss: fetch", color.small);
        fly(s + LEG * 1.7 + 100, BIG, [{ x: BUCKET.x + 60, y: BUCKET.y + BUCKET.h }, { x: CDN.x + 40, y: CDN.y - 14 }], "8 MB", color.big);
        fly(s + LEG * 1.7 + BIG + 200, LEG * 0.7, [{ x: CDN.x - 40, y: CDN.y + 14 }, { x: VIEW.x + 44, y: VIEW.y + 6 }], "8 MB", color.big);
        viewResults.push({ at: s + LEG * 2.4 + BIG + 200, ok: true, from: "bucket" });
      } else {
        fly(s + LEG * 0.7 + 80, LEG * 0.7, [{ x: CDN.x - 40, y: CDN.y + 14 }, { x: VIEW.x + 44, y: VIEW.y + 6 }], "8 MB (edge)", color.ok);
        viewResults.push({ at: s + LEG * 1.4 + 80, ok: true, from: "edge" });
      }
    } else {
      fly(s, LEG * 1.4, [out(VIEW, 44), { x: 430, y: 250 }, { x: BUCKET.x, y: BUCKET.y + BUCKET.h - 30 }], "GET photo 7", color.small);
      fly(s + LEG * 1.4 + 120, BIG * 1.2, [{ x: BUCKET.x, y: BUCKET.y + BUCKET.h - 14 }, { x: 430, y: 266 }, { x: VIEW.x + 44, y: VIEW.y + 6 }], "8 MB", color.big);
      viewResults.push({ at: s + LEG * 1.4 + 120 + BIG * 1.2, ok: true, from: "bucket" });
    }
  }

  const end = Math.max(...flights.map((f) => f.start + f.dur));
  return { total: end + 600, flights, savedAt, appMb, viewOk: viewResults.every((v) => v.ok), viewResults };
}

function Box({ at, w = 104, h = 56, title, sub, tone = "blue", children }: { at: Pt; w?: number; h?: number; title: string; sub?: string; tone?: "blue" | "magenta" | "grey"; children?: ReactNode }) {
  const stroke = tone === "magenta" ? "#c2389a" : tone === "grey" ? "#9a948a" : "#2f6fea";
  const fill = tone === "magenta" ? "#fbe8f3" : tone === "grey" ? "#f1ece3" : "#f3f6ff";
  return (
    <g transform={`translate(${at.x} ${at.y})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={14} fill={fill} stroke={stroke} strokeWidth={2.5} />
      <text x={0} y={sub ? -4 : 5} textAnchor="middle" fontSize={12} fontWeight={800} fill="#1f2430">
        {title}
      </text>
      {sub && (
        <text x={0} y={13} textAnchor="middle" fontSize={10.5} fill="#5b6272" fontFamily="var(--font-geist-mono)">
          {sub}
        </text>
      )}
      {children}
    </g>
  );
}

export default function ObjectStorageScene() {
  const [step, setStep] = useState(0);
  const [params, setParams] = useState<Params>(STEPS[0].preset);
  const build = useCallback(() => buildRun(params), [params]);
  const { run, t, restart } = useLoopRun(build, 1400);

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

  const saved = t >= run.savedAt;
  const zoneDown = params.zoneDown && t >= 2800;
  const appMb = run.appMb.filter((x) => x <= t).length * 8;
  const views = run.viewResults.filter((v) => v.at <= t);
  const lastView = views.at(-1);
  const edgeCached = params.cdn && views.some((v) => v.from === "bucket");
  const copies = params.store === "disk" ? 1 : zoneDown ? 2 : 3;

  return (
    <StoryPlayer
      steps={STEPS}
      step={step}
      onStep={goTo}
      stage={
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="A photo uploaded to object storage, directly or through an app server, then downloaded by viewers">
          <Laptop x={MO.x} y={MO.y} label="Mo uploads" status={saved ? { text: "uploaded ✓", tone: "ok" } : t > 300 ? { text: "uploading…", tone: "wait" } : undefined} />
          <Laptop
            x={VIEW.x}
            y={VIEW.y}
            label="Friends viewing"
            status={lastView && t - lastView.at < 1400 ? (lastView.ok ? { text: lastView.from === "edge" ? "photo ✓ (fast)" : "photo ✓", tone: "ok" } : { text: "image missing", tone: "fail" }) : undefined}
          />

          {APP.map((a, i) => (
            <Box key={i} at={a} title={`App server ${i + 1}`} sub={params.store === "disk" ? (i === 0 && saved ? "disk: 7.jpg" : "disk: (empty)") : "no files kept"} />
          ))}
          <Box at={DB} title="Database" sub={saved && params.store === "bucket" ? "7 → photos/mo/7.jpg" : params.store === "disk" ? "7 → server 1 disk" : "photo rows"} w={150} tone="grey" />

          {params.store === "bucket" && (
            <g>
              <rect x={BUCKET.x} y={BUCKET.y} width={BUCKET.w} height={BUCKET.h} rx={18} fill="#fffdf8" stroke="#c77700" strokeWidth={2.5} />
              <text x={BUCKET.x + 16} y={BUCKET.y + 24} fontSize={13} fontWeight={800} fill="#1f2430">
                Bucket: snip-photos
              </text>
              <text x={BUCKET.x + 16} y={BUCKET.y + 42} fontSize={10.5} fill="#5b6272" fontFamily="var(--font-geist-mono)">
                {saved ? "photos/mo/7.jpg · 8 MB" : "(waiting for the upload)"}
              </text>
              {["Zone A", "Zone B", "Zone C"].map((z, i) => {
                const down = zoneDown && i === 0;
                const cx = BUCKET.x + 38 + i * 68;
                const cy = BUCKET.y + 120;
                return (
                  <g key={z} transform={`translate(${cx} ${cy})`}>
                    <path d="M-24 -20 v40 a24 7 0 0 0 48 0 v-40" fill={down ? "#ece8e1" : "#fff1d6"} stroke={down ? "#9a948a" : "#c77700"} strokeWidth={2} />
                    <ellipse cx={0} cy={-20} rx={24} ry={7} fill="#fff" stroke={down ? "#9a948a" : "#c77700"} strokeWidth={2} />
                    <text x={0} y={6} textAnchor="middle" fontSize={11} fontWeight={800} fill={down ? "#d64545" : "#1f2430"}>
                      {down ? "✕" : saved ? "7.jpg" : ""}
                    </text>
                    <text x={0} y={46} textAnchor="middle" fontSize={10.5} fill={down ? "#d64545" : "#5b6272"}>
                      {down ? "zone down" : z}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {params.cdn && params.store === "bucket" && (
            <Box at={CDN} w={150} title="CDN edge, nearby" sub={edgeCached ? "cached: 7.jpg" : "cache empty"} tone="magenta" />
          )}

          <Flights flights={run.flights} t={t} />
        </svg>
      }
      settings={
        <>
          <Choice
            label="Where photos are stored"
            value={params.store}
            options={[
              { value: "disk", label: "App server disk" },
              { value: "bucket", label: "Object storage" },
            ]}
            onChange={(v) => set("store", v)}
          />
          <Choice
            label="How the app uploads"
            value={params.upload}
            options={[
              { value: "via-app", label: "Through the server" },
              { value: "direct", label: "Signed URL, direct" },
            ]}
            onChange={(v) => set("upload", v)}
          />
          <Toggle label="CDN in front of the bucket" checked={params.cdn} onChange={(v) => set("cdn", v)} />
          <Toggle label="A data-centre zone fails" checked={params.zoneDown} onChange={(v) => set("zoneDown", v)} />
        </>
      }
      metrics={
        <div className="grid grid-cols-2 gap-2">
          <Metric label="MB through app servers" value={`${appMb} MB`} tone={appMb > 8 ? "bad" : appMb > 0 ? "warn" : "good"} />
          <Metric label="Friends can see it" value={run.viewOk ? "yes" : "no (404)"} tone={run.viewOk ? "good" : "bad"} />
          <Metric label="Copies of the photo" value={String(copies)} tone={copies < 2 ? "bad" : "good"} />
          <Metric label="Downloads served from" value={params.store === "disk" ? "app server" : params.cdn ? "nearby edge" : "bucket"} />
        </div>
      }
    />
  );
}
