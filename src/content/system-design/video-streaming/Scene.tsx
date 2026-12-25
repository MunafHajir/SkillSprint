"use client";

import { DesignWalkthrough, type DesignStep } from "@/components/scene/DesignWalkthrough";
import type { Hop, SceneNode } from "@/content/case-studies/types";

const NODES: SceneNode[] = [
  { id: "creator", x: 80, y: 90, icon: "🎬", label: "Creator", sub: "uploads 1 GB" },
  { id: "viewer", x: 80, y: 300, icon: "📺", label: "Viewer", sub: "phone on 4G" },
  { id: "api", x: 280, y: 195, icon: "⚙️", label: "Video API", sub: "metadata only" },
  { id: "raw", x: 500, y: 70, icon: "🪣", label: "Raw storage", sub: "original files" },
  { id: "queue", x: 500, y: 195, icon: "📨", label: "Job queue", sub: "transcode jobs" },
  { id: "workers", x: 720, y: 70, icon: "🏭", label: "Transcoders", sub: "many in parallel" },
  { id: "store", x: 720, y: 200, icon: "🗃️", label: "Video storage", sub: "4-sec segments" },
  { id: "cdn", x: 500, y: 330, icon: "🌍", label: "CDN", sub: "edges near viewers" },
];
const LINKS: [string, string][] = [
  ["creator", "api"],
  ["viewer", "api"],
  ["creator", "raw"],
  ["api", "queue"],
  ["queue", "workers"],
  ["raw", "workers"],
  ["workers", "store"],
  ["store", "cdn"],
  ["viewer", "cdn"],
];

const T = 750;
const hop = (from: string, to: string, label: string, at: number, kind: Hop["kind"] = "request", extra: Partial<Hop> = {}): Hop => ({ from, to, label, at, dur: T, kind, ...extra });

const STEPS: DesignStep[] = [
  {
    title: "Requirements and numbers",
    caption: (
      <>
        Creators upload videos; viewers watch them smoothly on any device and connection. Assume{" "}
        <b>500 hours uploaded a minute</b> and <b>1 billion hours watched a day</b>. Watching is about{" "}
        <b>1,400× bigger</b> than uploading, and video bandwidth dwarfs everything else.
      </>
    ),
    frame: {
      dim: ["queue", "workers", "raw"],
      boards: [{ id: "n", x: 610, y: 260, w: 290, title: "Numbers", rows: [{ text: "upload: 500 h / min" }, { text: "watch: 1B h / day", tone: "info" }, { text: "≈ 1,400× more watching", tone: "ok" }] }],
    },
  },
  {
    title: "Upload straight to storage",
    caption: (
      <>
        A 1 GB file shouldn&apos;t flow through the API servers. The API creates a video record and hands back a{" "}
        <b>pre-signed upload URL</b>; the app uploads <b>directly to object storage</b>, in resumable chunks so a dropped
        connection doesn&apos;t restart from zero.
      </>
    ),
    frame: {
      dim: ["viewer", "workers", "store", "cdn"],
      hops: [hop("creator", "api", "new video", 0), hop("api", "creator", "upload URL", T, "response"), hop("creator", "raw", "chunks 1…250", 2 * T, "request", { dur: 2 * T }), hop("raw", "api", "upload done", 4 * T, "response", { lane: 20 }), hop("api", "queue", "transcode v77", 5 * T)],
    },
  },
  {
    title: "Transcode in parallel",
    caption: (
      <>
        Workers take the job, split the video into chunks, and convert each chunk into several <b>qualities</b> (240p to
        4K) in parallel, cut into <b>~4-second segments</b>, plus a playlist (manifest) listing them all. A one-hour video
        finishes in minutes, not hours.
      </>
    ),
    frame: {
      dim: ["creator", "viewer", "cdn"],
      hops: [hop("queue", "workers", "job v77", 0), hop("raw", "workers", "original", 0, "request", { lane: 12 }), hop("workers", "store", "240p 480p 720p 1080p 4K", 2 * T, "request", { dur: 1.5 * T })],
      notes: [{ node: "workers", text: "× 40 chunks at once", tone: "info", at: T }],
    },
  },
  {
    title: "Watching: adaptive streaming",
    caption: (
      <>
        The player fetches the <b>manifest</b>, then segments one by one from the <b>CDN</b>. It measures its own speed:
        on fast Wi-Fi it asks for 1080p segments; when the train enters a tunnel it switches to 360p instead of freezing.
        That&apos;s <b>adaptive bitrate streaming</b> (HLS / DASH).
      </>
    ),
    frame: {
      dim: ["creator", "raw", "queue", "workers"],
      hops: [hop("viewer", "api", "watch v77", 0), hop("api", "viewer", "manifest URL", T, "response"), hop("viewer", "cdn", "seg 1 @1080p", 2 * T), hop("cdn", "viewer", "4 s of video", 3 * T, "response"), hop("viewer", "cdn", "seg 2 @360p (slow!)", 4 * T), hop("cdn", "viewer", "4 s of video", 5 * T, "response")],
      notes: [{ node: "viewer", text: "📉 speed drop → 360p", tone: "wait", at: 4 * T }],
    },
  },
  {
    title: "The CDN carries the load",
    caption: (
      <>
        Popular segments are cached at <b>edges near viewers</b>, so almost every request is answered there. Only a miss
        goes back to video storage. Very popular videos can even be <b>pushed to edges in advance</b>; the long tail of
        rarely watched videos stays in cheaper storage.
      </>
    ),
    frame: {
      dim: ["creator", "raw", "queue", "workers", "api"],
      hops: [hop("viewer", "cdn", "seg 9", 0), hop("cdn", "viewer", "hit ✓", T, "response"), hop("viewer", "cdn", "seg 10 (rare video)", 2 * T), hop("cdn", "store", "miss → fetch", 3 * T), hop("store", "cdn", "seg 10", 4 * T, "response"), hop("cdn", "viewer", "seg 10", 5 * T, "response")],
      notes: [{ node: "cdn", text: "≈ 95%+ hits", tone: "ok", at: T }],
    },
  },
  {
    title: "Trade-offs",
    caption: (
      <>
        Storing 5+ qualities multiplies storage, but makes playback smooth everywhere. Rarely watched videos can skip the
        top qualities until they get popular. Uploads are <b>asynchronous</b>: a video is &quot;processing&quot; for a few
        minutes before it&apos;s watchable, which is fine for creators and keeps the pipeline simple.
      </>
    ),
    frame: {
      boards: [{ id: "d", x: 610, y: 260, w: 290, title: "Decisions", rows: [{ text: "upload: direct, resumable", tone: "ok" }, { text: "transcode: async, parallel" }, { text: "serve: CDN + adaptive", tone: "info" }] }],
    },
  },
];

export default function VideoStreamingScene() {
  return (
    <DesignWalkthrough
      nodes={NODES}
      links={LINKS}
      steps={STEPS}
      numbers={[
        { label: "Watching vs uploading", value: "~1,400×", tone: "warn" },
        { label: "Segment length", value: "~4 s" },
        { label: "Qualities per video", value: "5+" },
        { label: "Served from the CDN", value: "95%+", tone: "good" },
      ]}
    />
  );
}
