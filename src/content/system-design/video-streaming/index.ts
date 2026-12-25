import type { TopicContent } from "@/content/types";
import Scene from "./Scene";

const MODEL_ANSWER = `REQUIREMENTS
  Upload videos (up to a few GB); watch on any device with quick start and few stalls; see title, views.
  Out of scope: comments, recommendations, live streaming.

NUMBERS
  500 hours uploaded/min ≈ 720,000 h/day; at ~1 GB/h raw ≈ 720 TB/day raw, more after 5+ renditions.
  1B hours watched/day ÷ 24 ≈ 42M people watching at any moment; × 3 Mbit/s ≈ 125 Tbit/s on average,
  more at peak -> only a CDN can do that.

UPLOAD
  POST /videos -> {videoId, uploadUrl (pre-signed, resumable)}
  client uploads chunks straight to object storage; storage event -> enqueue transcode job.

PROCESSING
  Split into chunks -> transcode each chunk × each rendition in parallel (240p…4K, H.264/AV1)
  -> 4 s segments + HLS/DASH manifest -> video storage; thumbnails; status = ready.
  Jobs are idempotent (re-running a chunk overwrites the same output), so failed workers just retry.

PLAYBACK
  GET /videos/:id -> metadata + manifest URL (signed, short-lived)
  player fetches segments from the CDN; picks the rendition from measured bandwidth and buffer.

DATA
  videos(id, owner, title, status, duration, created_at)    metadata DB, cached
  views counted via a queue + batch aggregation (approximate is fine)

TRADE-OFFS
  Storage × renditions for smooth playback; lazily create top renditions for unpopular videos.
  Async processing (minutes) instead of synchronous upload.
  CDN costs dominate; cache hit ratio is the key metric.`;

export const videoStreaming: TopicContent = {
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Why does the app upload the video directly to object storage instead of through the API?",
        options: ["The API can't read video", "Gigabyte files would tie up API servers; a pre-signed URL lets storage take the bytes", "It's cheaper to store in the API", "To skip transcoding"],
        answer: 1,
        explain: "Keep big byte streams off your app servers; they only handle small metadata requests.",
      },
      {
        id: "c2",
        prompt: "The viewer's connection slows down mid-video. What does adaptive streaming do?",
        options: ["Pauses until it recovers", "The player switches to a lower-quality version for the next segments", "Restarts the video", "Downloads the whole file"],
        answer: 1,
        explain: "Short segments in several qualities let the player change quality every few seconds.",
      },
      {
        id: "c3",
        prompt: "Where are nearly all video segments served from?",
        options: ["The Video API", "The transcoders", "CDN edges near viewers", "The creator's computer"],
        answer: 2,
        explain: "Only cache misses travel back to video storage.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "A design exercise: design Snip Video, from upload to playback, then compare with a model answer. Use paper or a doc. Takes about 30 minutes. Object storage, CDNs, Message queues and Estimation are the topics to lean on.",
    steps: [
      { title: "Requirements", body: "List what creators and viewers need, and what's out of scope. Set targets: time until a new upload is watchable, time to start playing, how often playback may stall." },
      { title: "Numbers", body: "Assume 500 hours uploaded a minute and 1 billion hours watched a day at ~3 Mbit/s. Estimate raw storage per day and average bandwidth. Which number decides the architecture?" },
      { title: "Upload path", body: "How does a 2 GB file get from a phone into storage without passing through your API servers, and survive a dropped connection?" },
      { title: "Processing", body: "Design the pipeline that turns one upload into something every device can play. How do you make a one-hour video ready in minutes? What happens when a worker crashes halfway?" },
      { title: "Playback", body: "How does a player start fast and keep playing when the network gets worse? Where are the bytes served from?" },
      { title: "Compare with a model answer", body: "Here's one good design. Where did yours differ, and why?", code: MODEL_ANSWER },
    ],
    check: [
      {
        id: "s1",
        prompt: "In the model answer, what does the bandwidth estimate (~125 Tbit/s on average) tell you?",
        options: ["One big server is enough", "Only a CDN spread around the world can serve it", "Videos should be smaller than 1 MB", "Uploads are the bottleneck"],
        answer: 1,
        explain: "That number dominates the design: serving must happen at edges near viewers.",
      },
      {
        id: "s2",
        prompt: "How does the model answer handle a transcoding worker that crashes?",
        options: ["The video is lost", "Jobs are idempotent, so the chunk is simply retried and overwrites the same output", "The creator re-uploads", "An engineer fixes it by hand"],
        answer: 1,
        explain: "Idempotent jobs plus a queue make retries safe and automatic.",
      },
      {
        id: "s3",
        prompt: "What trade-off does the model answer make for rarely watched videos?",
        options: ["Delete them", "Create the top qualities lazily, only when they become popular", "Serve them from the API", "Store them in the metadata DB"],
        answer: 1,
        explain: "It saves transcoding and storage on the long tail without hurting popular videos.",
      },
    ],
  },
};
