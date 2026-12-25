"use client";

import { DesignWalkthrough, type DesignStep } from "@/components/scene/DesignWalkthrough";
import type { Board, Hop, SceneNode } from "@/content/case-studies/types";

const NODES: SceneNode[] = [
  { id: "user", x: 80, y: 195, icon: "🧑", label: "User", sub: "browser / app" },
  { id: "api", x: 300, y: 195, icon: "⚙️", label: "API servers", sub: "stateless, behind an LB" },
  { id: "ids", x: 300, y: 318, icon: "🔢", label: "ID generator", sub: "counter ranges" },
  { id: "cache", x: 560, y: 80, icon: "⚡", label: "Cache", sub: "Redis: code → URL" },
  { id: "db", x: 560, y: 310, icon: "🗄️", label: "Database", sub: "links table" },
  { id: "queue", x: 820, y: 195, icon: "📨", label: "Click queue", sub: "counted later" },
];
const LINKS: [string, string][] = [
  ["user", "api"],
  ["api", "ids"],
  ["api", "cache"],
  ["api", "db"],
  ["api", "queue"],
];

const T = 800;
const hop = (from: string, to: string, label: string, at: number, kind: Hop["kind"] = "request", extra: Partial<Hop> = {}): Hop => ({ from, to, label, at, dur: T, kind, ...extra });
const numbers = (rows: Board["rows"]): Board => ({ id: "numbers", x: 648, y: 256, w: 266, title: "Decisions", rows });

const STEPS: DesignStep[] = [
  {
    title: "Requirements and numbers",
    caption: (
      <>
        Turn a long URL into a short one like <code>snip.to/8q3Kd</code>, and redirect anyone who opens it. Assume{" "}
        <b>100 million new links a month</b> and <b>10 billion redirects</b>: about 40 creates and 4,000 redirects a
        second (peak ~12,000). <b>100 reads per write</b>: the redirect is the hot path.
      </>
    ),
    frame: {
      dim: ["ids", "cache", "queue"],
      boards: [
        {
          id: "req",
          x: 648,
          y: 256,
          w: 266,
          title: "Back of the envelope",
          rows: [
            { text: "creates   ≈ 40/s" },
            { text: "redirects ≈ 4,000/s" },
            { text: "read:write ≈ 100:1", tone: "ok" },
            { text: "5 years of links ≈ 3 TB" },
          ],
        },
      ],
    },
  },
  {
    title: "Creating a short link",
    caption: (
      <>
        The API gets a <b>unique number</b> from the ID generator (each server grabs a range, like 1,000 IDs at a time, so
        it rarely has to ask), saves <code>id → url</code>, and encodes the number in <b>base62</b> (0–9, a–z, A–Z): 7
        characters cover 3.5 trillion links.
      </>
    ),
    frame: {
      dim: ["cache", "queue"],
      hops: [hop("user", "api", "POST /shorten", 0), hop("api", "ids", "next id?", T), hop("ids", "api", "125839201", 2 * T, "response"), hop("api", "db", "save id → url", 3 * T), hop("api", "user", "snip.to/8q3Kd", 4 * T, "response")],
      notes: [{ node: "api", text: "125839201 → \"8q3Kd\"", tone: "info", at: 3 * T }],
    },
  },
  {
    title: "The hot path: redirect",
    caption: (
      <>
        Someone opens <code>snip.to/8q3Kd</code>. The API looks the code up in the <b>cache</b> first. A hit answers in
        about a millisecond with a <b>302 redirect</b> to the long URL. Popular links stay hot in the cache, and most
        redirects never touch the database.
      </>
    ),
    frame: {
      dim: ["ids", "queue"],
      hops: [hop("user", "api", "GET /8q3Kd", 0), hop("api", "cache", "8q3Kd?", T), hop("cache", "api", "hit: long URL", 2 * T, "response"), hop("api", "user", "302 → long URL", 3 * T, "response")],
      notes: [{ node: "cache", text: "hit ✓", tone: "ok", at: 2 * T }],
    },
  },
  {
    title: "Cache miss",
    caption: (
      <>
        For a link nobody&apos;s opened lately, the cache misses. The API decodes the code back to the number and reads the
        row by its <b>primary key</b> (an index lookup, fast at any size), then puts it in the cache for next time.
      </>
    ),
    frame: {
      dim: ["ids", "queue"],
      hops: [
        hop("user", "api", "GET /3xZ9a", 0),
        hop("api", "cache", "3xZ9a?", T),
        hop("cache", "api", "miss", 2 * T, "fail"),
        hop("api", "db", "WHERE id = 4518…", 3 * T),
        hop("db", "api", "long URL", 4 * T, "response"),
        hop("api", "cache", "store it", 5 * T),
        hop("api", "user", "302 → long URL", 5 * T, "response"),
      ],
    },
  },
  {
    title: "Counting clicks without slowing redirects",
    caption: (
      <>
        Link owners want click counts. Writing to the database on every redirect would make the hot path slow, so the API
        drops a small message on a <b>queue</b> and answers immediately. Workers count clicks in batches.
      </>
    ),
    frame: {
      dim: ["ids", "db"],
      hops: [hop("user", "api", "GET /8q3Kd", 0), hop("api", "cache", "8q3Kd?", T), hop("cache", "api", "hit", 2 * T, "response"), hop("api", "user", "302", 3 * T, "response"), hop("api", "queue", "click 8q3Kd", 3 * T, "request", { lane: 12 })],
      notes: [{ node: "queue", text: "+1 click, later", tone: "info", at: 4 * T }],
    },
  },
  {
    title: "Trade-offs and protection",
    caption: (
      <>
        <b>302 vs 301</b>: a permanent 301 is cached by browsers, which means fewer requests but no click counting. Rate
        limit <b>creates</b> per user to stop spam. Sequential codes are guessable, so add a random offset or use random
        IDs if that matters. Expired or abusive links get deleted (and evicted from the cache).
      </>
    ),
    frame: {
      boards: [
        numbers([
          { text: "302: counts every click", tone: "ok" },
          { text: "301: browser caches it", tone: "muted" },
          { text: "creates: 20/min per user" },
          { text: "codes: offset / random", tone: "info" },
        ]),
      ],
    },
  },
];

export default function UrlShortenerScene() {
  return (
    <DesignWalkthrough
      nodes={NODES}
      links={LINKS}
      steps={STEPS}
      numbers={[
        { label: "Redirects per second (avg)", value: "~4,000" },
        { label: "Creates per second", value: "~40" },
        { label: "Reads per write", value: "100 : 1", tone: "warn" },
        { label: "Storage, 5 years", value: "~3 TB" },
      ]}
    />
  );
}
