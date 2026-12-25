"use client";

import { DesignWalkthrough, type DesignStep } from "@/components/scene/DesignWalkthrough";
import type { Hop, SceneNode } from "@/content/case-studies/types";

const NODES: SceneNode[] = [
  { id: "mo", x: 80, y: 90, icon: "📸", label: "Mo posts", sub: "200 followers" },
  { id: "ana", x: 80, y: 300, icon: "📱", label: "Ana's feed", sub: "follows Mo & Zara" },
  { id: "api", x: 290, y: 195, icon: "⚙️", label: "Feed API", sub: "stateless" },
  { id: "posts", x: 520, y: 310, icon: "🗄️", label: "Posts DB", sub: "posts by id" },
  { id: "fanout", x: 520, y: 80, icon: "📨", label: "Fan-out workers", sub: "via a queue" },
  { id: "graph", x: 780, y: 80, icon: "🕸️", label: "Social graph", sub: "who follows whom" },
  { id: "cache", x: 780, y: 270, icon: "⚡", label: "Feed cache", sub: "a list per user" },
];
const LINKS: [string, string][] = [
  ["mo", "api"],
  ["ana", "api"],
  ["api", "posts"],
  ["api", "fanout"],
  ["fanout", "graph"],
  ["fanout", "cache"],
  ["api", "cache"],
];

const T = 800;
const hop = (from: string, to: string, label: string, at: number, kind: Hop["kind"] = "request", extra: Partial<Hop> = {}): Hop => ({ from, to, label, at, dur: T, kind, ...extra });

const STEPS: DesignStep[] = [
  {
    title: "Requirements and numbers",
    caption: (
      <>
        Users post, and see a feed of posts from people they follow, newest (or best) first, in <b>under 200 ms</b>.
        Assume <b>50M daily users</b>, 1 post per user per day, 20 feed opens per user per day, about 200 followers each.
        That&apos;s ~600 posts/s and <b>~12,000 feed reads/s</b>.
      </>
    ),
    frame: {
      dim: ["fanout", "graph", "cache", "posts"],
      boards: [{ id: "n", x: 590, y: 145, w: 250, title: "Numbers", rows: [{ text: "posts      ≈ 600/s" }, { text: "feed reads ≈ 12,000/s", tone: "ok" }] }],
    },
  },
  {
    title: "Posting",
    caption: (
      <>
        Mo posts. The API stores the post in the <b>posts DB</b> and drops a job on the fan-out <b>queue</b>, then
        answers Mo right away. Mo doesn&apos;t wait for followers&apos; feeds to update.
      </>
    ),
    frame: {
      dim: ["ana", "graph", "cache"],
      hops: [hop("mo", "api", "new post", 0), hop("api", "posts", "save post 91", T), hop("api", "fanout", "fan out post 91", T, "request", { lane: -30 }), hop("api", "mo", "posted ✓", 2 * T, "response")],
    },
  },
  {
    title: "Fan-out on write",
    caption: (
      <>
        A worker asks the social graph for Mo&apos;s <b>200 followers</b> and pushes post 91&apos;s ID onto the front of
        each follower&apos;s <b>feed list</b> in the cache. The expensive work happens once, at write time, so every read
        later is cheap.
      </>
    ),
    frame: {
      dim: ["mo", "ana", "api", "posts"],
      hops: [hop("fanout", "graph", "Mo's followers?", 0), hop("graph", "fanout", "200 user ids", T, "response"), hop("fanout", "cache", "push 91 × 200", 2 * T)],
      boards: [{ id: "c", x: 650, y: 330, w: 260, title: "Ana's feed list", rows: [{ text: "91, 88, 85, 80, 77 …", at: 3 * T, tone: "ok" }, { text: "88, 85, 80, 77 …", until: 3 * T, tone: "muted" }] }],
    },
  },
  {
    title: "Reading the feed",
    caption: (
      <>
        Ana opens Snip. The API reads her <b>precomputed list</b> of post IDs from the cache, fetches those posts
        (usually cached too), and returns the feed. Two fast lookups, no matter how many people Ana follows.
      </>
    ),
    frame: {
      dim: ["mo", "fanout", "graph"],
      hops: [hop("ana", "api", "GET /feed", 0), hop("api", "cache", "Ana's list?", T), hop("cache", "api", "[91, 88, 85…]", 2 * T, "response"), hop("api", "posts", "get 91, 88, 85…", 3 * T), hop("posts", "api", "posts", 4 * T, "response"), hop("api", "ana", "feed ✓", 5 * T, "response")],
    },
  },
  {
    title: "The celebrity problem",
    caption: (
      <>
        Zara has <b>50 million followers</b>. Fanning out her post means 50 million cache writes: minutes of lag and a
        flood of work. So use a <b>hybrid</b>: don&apos;t fan out accounts above a threshold. When Ana reads, the API
        merges Zara&apos;s latest posts into Ana&apos;s list (<b>fan-out on read</b>) just for those few accounts.
      </>
    ),
    frame: {
      dim: ["mo", "graph"],
      hops: [hop("ana", "api", "GET /feed", 0), hop("api", "cache", "Ana's list", T), hop("cache", "api", "[91, 88…]", 2 * T, "response"), hop("api", "posts", "Zara's latest?", 2 * T, "request", { lane: 14 }), hop("posts", "api", "[95, 90]", 3 * T, "response"), hop("api", "ana", "merged feed", 4 * T, "response")],
      notes: [{ node: "fanout", text: "skips Zara (50M)", tone: "info" }],
    },
  },
  {
    title: "Ranking, paging and trade-offs",
    caption: (
      <>
        Keep each list to the latest ~800 IDs; older posts come from the posts DB if anyone scrolls that far. Use a{" "}
        <b>cursor</b> (&quot;after post 77&quot;) for paging. A <b>ranking</b> step can reorder by what Ana engages with.
        Like counts can be a few seconds stale: the feed favours speed over perfect freshness.
      </>
    ),
    frame: {
      boards: [{ id: "d", x: 168, y: 262, w: 276, title: "Decisions", rows: [{ text: "push for most, pull for stars", tone: "ok" }, { text: "≈ 800 ids per list, cursors" }, { text: "stale like counts are OK", tone: "info" }] }],
    },
  },
];

export default function NewsFeedScene() {
  return (
    <DesignWalkthrough
      nodes={NODES}
      links={LINKS}
      steps={STEPS}
      numbers={[
        { label: "Feed reads per second", value: "~12,000" },
        { label: "Posts per second", value: "~600" },
        { label: "Writes per post (fan-out)", value: "~200", tone: "warn" },
        { label: "Fan-out for 50M followers", value: "skipped", tone: "good" },
      ]}
    />
  );
}
