import type { Board, CaseStudyContent, Hop } from "../types";

// Facts checked against YouTube's and Google's own pages (see `sources`).

const T = 800;
const hop = (from: string, to: string, label: string, at: number, kind: Hop["kind"] = "request", extra: Partial<Hop> = {}): Hop => ({ from, to, label, at, dur: T, kind, ...extra });

const upload = (rows: Board["rows"]): Board => ({ id: "upload", x: 20, y: 190, w: 240, title: "Priya's upload", rows });
const ladder = (rows: Board["rows"]): Board => ({ id: "ladder", x: 280, y: 190, w: 230, title: "Versions made", rows });

export const youtubeUploadPipeline: CaseStudyContent = {
  hook: "Priya filmed her cat's first snow day in 4K: 1.2 GB. She hits Upload on café Wi-Fi with ten minutes until her bus.",
  nodes: [
    { id: "phone", x: 90, y: 80, icon: "📱", label: "Priya's phone", sub: "café Wi-Fi" },
    { id: "upload", x: 330, y: 80, icon: "📥", label: "Upload service", sub: "takes chunks", brand: true },
    { id: "raw", x: 570, y: 80, icon: "🪣", label: "Original file", sub: "object storage" },
    { id: "workers", x: 815, y: 80, icon: "🏭", label: "Transcoders", sub: "thousands of machines" },
    { id: "edge", x: 815, y: 275, icon: "🌍", label: "Edge cache", sub: "near viewers" },
    { id: "viewer", x: 600, y: 275, icon: "📺", label: "Viewer", sub: "Lisbon, on 4G" },
  ],
  beats: [
    {
      title: "Priya taps Upload",
      lines: [
        "1.2 GB is far too big to send in one go over café Wi-Fi. The app cuts the file into chunks and sends them one after another.",
        "The upload service writes each chunk down as it arrives.",
      ],
      scene: {
        dim: ["workers", "edge", "viewer"],
        hops: [hop("phone", "upload", "chunk 1", 0), hop("phone", "upload", "chunk 2", T), hop("phone", "upload", "chunk 3", 2 * T), hop("upload", "raw", "save chunks", 1.5 * T, "request", { dur: 2 * T })],
        boards: [upload([{ text: "chunks 1–3 of 300 ✓", tone: "ok", at: 3 * T }])],
      },
    },
    {
      title: "The Wi-Fi drops at 70%",
      lines: ["Chunk 211 is halfway across when the café router restarts. Priya's bus is in six minutes."],
      scene: {
        dim: ["workers", "edge", "viewer"],
        hops: [hop("phone", "upload", "chunk 211", 0, "fail", { lost: true })],
        notes: [{ node: "phone", text: "no connection", tone: "fail", at: 0.6 * T }],
        boards: [upload([{ text: "chunks 1–210 ✓", tone: "ok" }, { text: "chunk 211 ✗", tone: "fail", at: 0.6 * T }])],
      },
      choice: {
        prompt: "The Wi-Fi comes back. What should the app do?",
        options: [
          { text: "Start the whole upload again", outcome: "840 MB sent again. Priya misses her bus, and so does the upload." },
          { text: "Ask the server which chunks it has, and send the rest", outcome: "The server says \"up to 210\". The app sends chunk 211 onward: 30% left, not 100%." },
          { text: "Give up and show an error", outcome: "Priya will try again tonight. Maybe." },
        ],
        best: 1,
        reveal: (
          <>
            A <b>resumable upload</b>: the upload has an ID, the server remembers how much it received, and the client
            picks up from there. YouTube&apos;s upload API works this way.
          </>
        ),
      },
    },
    {
      title: "One huge file, safely stored",
      lines: [
        "The last chunk lands. The upload service stitches them into the original file and puts it in object storage, which is built for big blobs like this.",
        "Then it drops a note on a work queue: \"new video, please process\", and tells Priya she's done.",
      ],
      scene: {
        dim: ["edge", "viewer"],
        hops: [hop("phone", "upload", "chunk 300", 0), hop("upload", "raw", "original.mp4 · 1.2 GB", T), hop("upload", "workers", "job: process video", 2 * T, "request", { lane: -30 }), hop("upload", "phone", "Uploaded ✓", 2 * T, "response")],
        boards: [upload([{ text: "300 of 300 ✓", tone: "ok" }, { text: "status: processing", tone: "info", at: 3 * T }])],
      },
      callout: {
        name: "Object storage + a work queue",
        body: "Big files go to storage built for blobs, never into a database. Slow work (processing) goes on a queue, so the upload can finish now and the heavy lifting happens in the background.",
        topic: "object-storage",
      },
    },
    {
      title: "Who's going to watch it?",
      lines: [
        "Priya's video is 4K. But her viewers are on old phones, smart TVs, laptops, slow trains and fast fibre.",
        "A 4K stream would stall on a weak connection, and wouldn't play at all on some devices.",
      ],
      scene: { dim: ["phone", "upload", "edge", "viewer"], notes: [{ node: "raw", text: "4K only", tone: "wait" }] },
      choice: {
        prompt: "What should YouTube store?",
        options: [
          { text: "Just the original 4K file", outcome: "Most phones on mobile data would buffer forever." },
          { text: "Several versions, from tiny to 4K", outcome: "Every viewer gets a version their device and connection can handle." },
          { text: "Convert it fresh each time someone presses play", outcome: "A popular video would be converted millions of times. Enormous waste, and a slow start." },
        ],
        best: 1,
        reveal: (
          <>
            Make a <b>ladder of versions</b> once (from 144p up to the original quality) and reuse them for every viewer.
            Storage is cheaper than converting the same video over and over.
          </>
        ),
      },
    },
    {
      title: "Many machines, one video",
      lines: [
        "Converting a long 4K video on one machine would take ages. So the video is cut into short pieces, and different machines convert different pieces at the same time.",
        "Google even designed its own video transcoding chip for this job, and reported up to 20–33× better compute efficiency than its previous system.",
      ],
      scene: {
        dim: ["phone", "upload", "edge", "viewer"],
        hops: [hop("raw", "workers", "piece 1", 0, "request", { lane: -16 }), hop("raw", "workers", "piece 2", 0.2 * T), hop("raw", "workers", "piece 3", 0.4 * T, "request", { lane: 16 })],
        notes: [{ node: "workers", text: "in parallel", tone: "info", at: T }],
        boards: [ladder([{ text: "144p  ✓", tone: "ok", at: 1.5 * T }, { text: "360p  ✓", tone: "ok", at: 2 * T }, { text: "720p  ✓", tone: "ok", at: 2.6 * T }, { text: "1080p ✓   4K …", tone: "info", at: 3.2 * T }])],
      },
      callout: {
        name: "Split the work, use many workers",
        body: "A queue hands out pieces to many workers. If one crashes, its piece goes back on the queue and another worker picks it up. That's why each piece's job must be safe to repeat.",
        topic: "message-queues",
      },
    },
    {
      title: "Low quality first",
      lines: [
        "The small versions finish first, so the video can go live before the 4K version is ready.",
        "You may have seen it on your own uploads: \"HD processing\" for a while after the video is already watchable.",
      ],
      scene: {
        dim: ["phone", "upload", "viewer"],
        hops: [hop("workers", "edge", "ready: 144p–1080p", 0, "response")],
        boards: [upload([{ text: "status: live ✓ (4K still processing)", tone: "ok", at: T }]), ladder([{ text: "144p–1080p ✓", tone: "ok" }, { text: "4K  …", tone: "muted" }])],
      },
    },
    {
      title: "Little pieces and a playlist",
      lines: [
        "Each version is cut again into segments a few seconds long, plus a small playlist file (a manifest) that lists every segment of every version.",
        "A player never downloads \"the video\". It downloads the manifest, then segment after segment.",
      ],
      scene: {
        dim: ["phone", "upload", "raw"],
        boards: [ladder([{ text: "manifest: 6 versions", tone: "info" }, { text: "720p: seg 1, seg 2, seg 3 …" }, { text: "360p: seg 1, seg 2, seg 3 …" }])],
      },
    },
    {
      title: "Watching from Lisbon",
      lines: [
        "Ana in Lisbon taps the cat video. Her player doesn't fetch it from a data centre across the ocean: it fetches from a cache much closer to her.",
        "Through Google Global Cache, many internet providers serve Google content from inside their own networks, so popular videos are often only a few hops away.",
      ],
      scene: {
        dim: ["phone", "upload", "raw"],
        hops: [hop("viewer", "edge", "manifest + seg 1", 0), hop("edge", "viewer", "seg 1 (cache hit)", T, "response")],
        notes: [{ node: "edge", text: "hit ✓", tone: "ok", at: T }],
      },
      callout: {
        name: "Content delivery network",
        body: "Copies of popular content are kept at many locations near viewers. Most requests are answered nearby: faster for the viewer, far cheaper for the long-distance network.",
        topic: "cdns",
      },
    },
    {
      title: "The train enters a tunnel",
      lines: ["Ana is watching in 720p when her connection drops to a trickle."],
      scene: {
        dim: ["phone", "upload", "raw", "workers"],
        hops: [hop("viewer", "edge", "seg 7 @720p", 0), hop("edge", "viewer", "seg 7 (slow…)", T, "response")],
        notes: [{ node: "viewer", text: "buffer running low", tone: "wait", at: 1.6 * T }],
      },
      choice: {
        prompt: "What should Ana's player do?",
        options: [
          { text: "Keep fetching 720p and wait", outcome: "The spinner of doom. She gives up on the cat." },
          { text: "Ask for the next segments in a lower quality", outcome: "The picture gets softer for a few seconds, but the video keeps playing." },
          { text: "Stop and download the whole video first", outcome: "Over a trickle? She'll be home before it starts." },
        ],
        best: 1,
        reveal: (
          <>
            <b>Adaptive bitrate streaming</b>: the player watches its own download speed and buffer, and picks the version
            of each next segment to match. Short segments make switching seamless.
          </>
        ),
      },
    },
    {
      title: "Why it matters at YouTube's size",
      lines: ["Every one of these videos has to be stored, converted into a ladder of versions and spread to caches worldwide."],
      scene: { boards: [upload([{ text: "status: live ✓", tone: "ok" }])] },
      scale: {
        figure: "500+ hours",
        label: "of video uploaded to YouTube every minute, on average, as YouTube reported in 2021",
        source: { label: "YouTube blog: a new era of video infrastructure (2021)", url: "https://blog.youtube/inside-youtube/new-era-video-infrastructure/" },
      },
    },
    {
      title: "The trade-off",
      lines: ["Priya caught her bus, and the cat video played smoothly in a tunnel in Lisbon. Here's what that took."],
      scene: { boards: [upload([{ text: "status: live ✓", tone: "ok" }]), ladder([{ text: "144p … 4K ✓", tone: "ok" }])] },
      tradeoff: {
        gained: [
          "Uploads survive flaky connections",
          "Videos go live fast, and play on every device",
          "Smooth playback on bad networks, served from nearby",
        ],
        cost: [
          "Many stored versions of every video",
          "A huge fleet of conversion machines (and custom chips)",
          "Caches all over the world to run and fill",
          "Videos aren't watchable the instant the upload finishes",
        ],
        small:
          "For your own app: upload big files straight to object storage in resumable chunks, process them from a queue in the background, and serve them through a CDN. Even two versions (small and full) make a real difference on phones.",
      },
    },
  ],
  check: [
    {
      id: "cs1",
      prompt: "The Wi-Fi drops at 70%. With a resumable upload, what happens next?",
      options: ["The upload restarts from zero", "The app asks what the server has and sends only the rest", "The video is uploaded in low quality", "The server guesses the missing part"],
      answer: 1,
      explain: "The server remembers how much it received; the client resumes from there.",
    },
    {
      id: "cs2",
      prompt: "Why does YouTube store several versions of each video?",
      options: ["As backups", "So every device and connection gets a version it can play smoothly", "For copyright checks", "Because 4K can't be stored"],
      answer: 1,
      explain: "A ladder of qualities, made once and reused for every viewer.",
    },
    {
      id: "cs3",
      prompt: "Why is the video split into pieces before converting it?",
      options: ["To make it smaller", "So many machines can convert different pieces at the same time", "To remove the sound", "Because players need pieces"],
      answer: 1,
      explain: "Parallel work turns hours into minutes.",
    },
    {
      id: "cs4",
      prompt: "Ana's connection drops. What lets her video keep playing?",
      options: ["A bigger cache", "The player switching to a lower-quality version for the next segments", "Downloading the whole file", "Pausing the server"],
      answer: 1,
      explain: "Adaptive bitrate streaming picks each segment's quality to match the connection.",
    },
  ],
  sources: [
    { label: "YouTube Data API: resumable uploads", url: "https://developers.google.com/youtube/v3/guides/using_resumable_upload_protocol" },
    { label: "YouTube blog: a new era of video infrastructure (its video transcoding chip, 2021)", url: "https://blog.youtube/inside-youtube/new-era-video-infrastructure/" },
    { label: "Google Global Cache (caches inside ISP networks)", url: "https://support.google.com/interconnect/answer/9058809" },
  ],
};
