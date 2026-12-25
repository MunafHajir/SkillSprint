"use client";

import { DesignWalkthrough, type DesignStep } from "@/components/scene/DesignWalkthrough";
import type { Hop, SceneNode } from "@/content/case-studies/types";

const NODES: SceneNode[] = [
  { id: "fans", x: 80, y: 195, icon: "🧑‍🤝‍🧑", label: "Fans", sub: "2 million at 10:00" },
  { id: "room", x: 260, y: 195, icon: "⏳", label: "Waiting room", sub: "lets 2,000/min in" },
  { id: "api", x: 450, y: 195, icon: "⚙️", label: "Booking API", sub: "stateless" },
  { id: "cache", x: 450, y: 60, icon: "⚡", label: "Seat map cache", sub: "seconds stale is OK" },
  { id: "db", x: 650, y: 195, icon: "🗄️", label: "Inventory DB", sub: "one row per seat" },
  { id: "pay", x: 840, y: 195, icon: "💳", label: "Payments", sub: "external" },
  { id: "sweeper", x: 650, y: 335, icon: "🧹", label: "Expiry job", sub: "frees old holds" },
];
const LINKS: [string, string][] = [
  ["fans", "room"],
  ["room", "api"],
  ["api", "cache"],
  ["api", "db"],
  ["api", "pay"],
  ["db", "sweeper"],
];

const T = 750;
const hop = (from: string, to: string, label: string, at: number, kind: Hop["kind"] = "request", extra: Partial<Hop> = {}): Hop => ({ from, to, label, at, dur: T, kind, ...extra });

const STEPS: DesignStep[] = [
  {
    title: "Requirements and numbers",
    caption: (
      <>
        Sell <b>50,000 seats</b> for a concert. <b>Never sell a seat twice</b>, and let people pick a seat, then pay. At
        10:00, <b>2 million fans</b> show up at once, 40 for every seat. Normal traffic is a trickle; the on-sale is a
        spike thousands of times bigger.
      </>
    ),
    frame: {
      dim: ["cache", "pay", "sweeper"],
      boards: [{ id: "n", x: 20, y: 288, w: 270, title: "Numbers", rows: [{ text: "seats: 50,000" }, { text: "fans at 10:00: 2,000,000", tone: "fail" }, { text: "rule: no seat sold twice", tone: "ok" }] }],
    },
  },
  {
    title: "The race",
    caption: (
      <>
        Ana and Mo both see seat <b>B12</b> as free and click at the same moment. If the code reads &quot;free?&quot;
        and then writes &quot;sold&quot; as two steps, both reads say yes and <b>both get the seat</b>. Checking and
        claiming must be <b>one atomic step</b>.
      </>
    ),
    frame: {
      dim: ["room", "cache", "pay", "sweeper"],
      hops: [hop("fans", "api", "Ana: B12", 0, "request", { lane: -12 }), hop("fans", "api", "Mo: B12", 0, "request", { lane: 12 }), hop("api", "db", "B12 free? ×2", T), hop("db", "api", "yes, yes", 2 * T, "response"), hop("api", "db", "sold to Ana / Mo", 3 * T, "fail")],
      notes: [{ node: "db", text: "B12 sold twice ✗", tone: "fail", at: 4 * T }],
    },
  },
  {
    title: "Hold the seat atomically",
    caption: (
      <>
        One conditional update does both:{" "}
        <code>UPDATE seats SET status=&apos;held&apos;, holder=Ana, until=now+10min WHERE id=&apos;B12&apos; AND status=&apos;free&apos;</code>. The
        database runs them one at a time: Ana&apos;s changes <b>1 row</b>, Mo&apos;s changes <b>0 rows</b> and he&apos;s told
        to pick another seat.
      </>
    ),
    frame: {
      dim: ["room", "cache", "pay", "sweeper"],
      hops: [
        hop("fans", "api", "Ana: B12", 0, "request", { lane: -12 }),
        hop("fans", "api", "Mo: B12", 0, "request", { lane: 12 }),
        hop("api", "db", "hold B12 IF free ×2", T),
        hop("db", "api", "Ana: 1 row ✓", 2 * T, "response", { lane: -12 }),
        hop("db", "api", "Mo: 0 rows", 2 * T, "fail", { lane: 12 }),
        hop("api", "fans", "Ana ✓ · Mo: taken", 3 * T, "response"),
      ],
      notes: [{ node: "db", text: "B12 held by Ana", tone: "ok", at: 2 * T }],
    },
  },
  {
    title: "Pay, or let it go",
    caption: (
      <>
        Ana pays within 10 minutes, and the seat becomes <b>sold</b>. The payment call uses an{" "}
        <b>idempotency key</b> so a retry never charges her twice. If she walks away, the <b>expiry job</b> flips
        expired holds back to <b>free</b>, and the seat goes back on sale.
      </>
    ),
    frame: {
      dim: ["room", "cache"],
      hops: [hop("fans", "api", "Ana pays", 0), hop("api", "pay", "charge (key: hold-B12)", T), hop("pay", "api", "paid ✓", 2 * T, "response"), hop("api", "db", "B12: held → sold", 3 * T), hop("sweeper", "db", "free holds past 10 min", 3 * T, "request", { lane: 10 })],
      notes: [{ node: "db", text: "B12 sold to Ana ✓", tone: "ok", at: 4 * T }],
    },
  },
  {
    title: "Surviving 10:00",
    caption: (
      <>
        2 million people can&apos;t all hit the database at once. A <b>waiting room</b> queues them and lets them in at a
        rate the system can handle (2,000 a minute), in fair order. The seat map is served from a <b>cache</b> that may be
        a few seconds stale; the database&apos;s atomic hold is still the final word.
      </>
    ),
    frame: {
      dim: ["pay", "sweeper"],
      hops: [hop("fans", "room", "2M arrive", 0), hop("room", "api", "2,000 / min", T), hop("api", "cache", "seat map", 2 * T), hop("cache", "api", "≈ free seats", 3 * T, "response"), hop("api", "db", "hold IF free", 3 * T, "request", { lane: 10 })],
      notes: [{ node: "room", text: "you're #48,211", tone: "info", at: T }],
    },
  },
  {
    title: "Trade-offs",
    caption: (
      <>
        Inventory needs <b>strong consistency</b> (one database, or one shard per event, with atomic updates); browsing
        can be <b>eventually consistent</b> and cached. Holds trade a little availability (seats locked for 10 minutes)
        for a fair checkout. The waiting room trades waiting for not falling over.
      </>
    ),
    frame: {
      boards: [{ id: "d", x: 20, y: 290, w: 300, title: "Decisions", rows: [{ text: "holds: atomic, strongly consistent", tone: "ok" }, { text: "seat map: cached, a bit stale", tone: "info" }, { text: "spike: waiting room" }] }],
    },
  },
];

export default function TicketBookingScene() {
  return (
    <DesignWalkthrough
      nodes={NODES}
      links={LINKS}
      steps={STEPS}
      numbers={[
        { label: "Fans per seat", value: "40", tone: "warn" },
        { label: "Let in per minute", value: "2,000" },
        { label: "Hold time", value: "10 min" },
        { label: "Seats sold twice", value: "0", tone: "good" },
      ]}
    />
  );
}
