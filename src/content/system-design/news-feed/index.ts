import type { TopicContent } from "@/content/types";
import Scene from "./Scene";

const MODEL_ANSWER = `REQUIREMENTS
  Post text/photos; see posts from people I follow; newest or ranked first; feed in < 200 ms p99.
  Out of scope: comments, ads, search.

NUMBERS
  50M daily users × 1 post = 50M posts/day ≈ 600/s
  50M × 20 feed opens = 1B reads/day ≈ 12,000/s (peak ~3×)
  avg 200 followers -> ~120,000 feed-list writes/s from fan-out

API
  POST /posts {text, photoKey}          -> {postId}
  GET  /feed?cursor=<postId>&limit=20    -> {posts: [...], nextCursor}

DATA
  posts(post_id PK, author_id, text, photo_key, created_at)   sharded by post_id
  follows(follower_id, followee_id)                            the social graph
  feed:<user_id> -> list of the latest ~800 post ids           in Redis

DESIGN
  Write: save post -> enqueue fan-out -> workers push the id to each follower's list.
  Read:  read my list -> fetch the posts (post cache in front of the DB) -> rank -> page.
  Celebrities (> ~100k followers): no fan-out; merge their recent posts at read time.
  Inactive users: skip fan-out; rebuild their list on their next visit.

TRADE-OFFS
  Fast reads, paid for with write amplification (one post -> many list writes).
  Feeds are eventually consistent: a new post can take a few seconds to appear.
  Lists are a cache: if lost, rebuild from posts + follows.`;

export const newsFeed: TopicContent = {
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "In fan-out on write, when is most of the work done?",
        options: ["When someone reads their feed", "When someone posts: the post ID is pushed to every follower's list", "At midnight", "Never"],
        answer: 1,
        explain: "Expensive writes, cheap reads, which suits a feed read far more than it's written.",
      },
      {
        id: "c2",
        prompt: "Why isn't a celebrity with 50M followers fanned out?",
        options: ["They post rarely", "One post would mean 50M list writes: huge lag and load", "Their followers don't use the app", "Celebrities aren't allowed to post"],
        answer: 1,
        explain: "For those few accounts, merging their posts at read time is far cheaper.",
      },
      {
        id: "c3",
        prompt: "What does the feed API read when Ana opens her feed?",
        options: ["Every post from everyone she follows", "Her precomputed list of post IDs, then those posts", "The whole posts table", "Only celebrity posts"],
        answer: 1,
        explain: "Two quick lookups, independent of how many people she follows.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "A design exercise: design Snip's news feed yourself, step by step, then compare with a model answer. Use paper or a doc. Takes about 30 minutes. Revisit Caching, Message queues and Sharding if you get stuck.",
    steps: [
      { title: "Requirements", body: "Write 3–4 functional requirements and an out-of-scope list. Add non-functional targets: feed latency, freshness (how quickly must a post appear?), availability." },
      { title: "Numbers", body: "Assume 50M daily users, 1 post each per day, 20 feed opens each per day, 200 followers on average. Estimate posts per second, feed reads per second, and how many list writes per second fan-out would cause." },
      { title: "API and data", body: "Sketch the two main endpoints (create a post, get the feed with paging) and the tables or key-value structures you'd store." },
      { title: "Read path vs write path", body: "Decide: build each feed when it's read, or precompute it when posts are written? Write down what each costs for a normal user and for an account with 50 million followers." },
      { title: "Failure and growth", body: "What happens if the feed cache is lost? If fan-out workers fall behind? If daily users grow 10×?" },
      { title: "Compare with a model answer", body: "Here's one good design. Where did yours differ, and why?", code: MODEL_ANSWER },
    ],
    check: [
      {
        id: "s1",
        prompt: "In the model answer, roughly how many feed-list writes per second does fan-out cause?",
        options: ["About 600", "About 12,000", "About 120,000", "About 50 million"],
        answer: 2,
        explain: "600 posts/s × 200 followers ≈ 120,000 list writes per second: the price of fast reads.",
      },
      {
        id: "s2",
        prompt: "What does the model answer do for inactive users?",
        options: ["Fans out to them anyway", "Skips their fan-out and rebuilds their list when they next visit", "Deletes their account", "Sends them emails"],
        answer: 1,
        explain: "No point updating lists nobody reads; rebuild on demand instead.",
      },
      {
        id: "s3",
        prompt: "If the feed cache is lost, what does the model answer rely on?",
        options: ["Nothing, feeds are gone", "Rebuilding lists from the posts and follows tables, which are the source of truth", "Backups of Redis only", "Users reposting"],
        answer: 1,
        explain: "Feed lists are a derived cache; the durable data lives in the databases.",
      },
    ],
  },
};
