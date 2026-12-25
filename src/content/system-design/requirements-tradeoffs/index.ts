import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";

const MODEL_ANSWER = `GOAL
  Let Snip users share moments that disappear after 24 hours.

USERS & CORE ACTIONS (functional)
  1. Post a story (photo, or video up to 15 s).
  2. See a tray of stories from people I follow, unseen first.
  3. Watch a story; it expires 24 h after posting.
  4. Authors see a list of viewers.

OUT OF SCOPE (for now)
  Replies, stickers, music, close-friends lists, ads.

NON-FUNCTIONAL (with numbers)
  Scale:        10M daily users; 2M stories/day (~25/s average, ~100/s at peak)
                each user opens the tray ~10×/day
                -> ~1,200 tray reads/s average, ~5,000/s peak
  Read:write    ~50:1, read-heavy
  Latency       tray < 200 ms p99; first story frame < 1 s
  Availability  99.9%; viewing matters more than posting (posting can queue)
  Consistency   followers may see a new story a few seconds late: fine
  Durability    never lose a story before it expires; delete it after 24 h

KEY TRADE-OFFS
  - Eventual consistency for the tray, in exchange for speed and availability.
  - Precompute each user's tray (fan-out on write) for normal accounts; build on read
    for celebrities with millions of followers (see the news-feed design problem).
  - Media in object storage + CDN; only metadata in the database.
  - Expiry with a TTL / lifecycle rule instead of a cleanup job scanning everything.

OPEN QUESTIONS
  Do viewer lists also expire after 24 h?  Which regions at launch?`;

export const requirementsTradeoffs: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Which of these is a non-functional requirement?",
        options: ["Users can post a story", "Followers see stories newest first", "The story tray loads in under 200 ms at p99", "Stories disappear after 24 hours"],
        answer: 2,
        explain: "It says how well, not what. The others are features (functional).",
      },
      {
        id: "k2",
        prompt: "Why write non-functional requirements with numbers?",
        options: ["Numbers look professional", "They turn vague wishes into decisions, like whether a cache or shards are needed", "Interviewers require them", "So the system can't change later"],
        answer: 1,
        explain: "\"Fast\" can mean anything; \"p99 under 200 ms at 5,000 reads/s\" tells you what to build.",
      },
      {
        id: "k3",
        prompt: "Why keep an explicit out-of-scope list?",
        options: ["To avoid doing any work", "Saying 'not now' is a decision; it keeps the design focused and the trade-offs clear", "It's required by law", "Out-of-scope items are built first"],
        answer: 1,
        explain: "Scope creep quietly breaks designs. Writing it down makes it visible.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "A design exercise, no code: turn a one-line request into a one-page brief, then compare yours with a model answer. Use paper, a doc or a text file. Takes about 25 minutes. There's no single right answer; the questions check that you can explain the model brief's choices.",
    steps: [
      {
        title: "The request",
        body: "Your product manager writes: \"Let's add stories to Snip: photos or short videos that disappear after a day.\" Before reading further, write down five questions you'd ask them.",
      },
      {
        title: "Functional requirements",
        body: "List the 3–5 core things users must be able to do. Then write an out-of-scope list of at least three features you'll deliberately leave out.",
      },
      {
        title: "Numbers",
        body: "Assume Snip has 10 million daily users, 1 in 5 posts a story each day, and each user opens the stories tray about 10 times a day. Work out stories per second (average and a 4× peak) and tray reads per second. Is the system read-heavy or write-heavy?",
      },
      {
        title: "Non-functional requirements",
        body: "Write targets with numbers for latency, availability, consistency and durability. For each, note what would happen to users if you missed it.",
      },
      {
        title: "Trade-offs",
        body: "Name at least three trade-offs you'd make and why (think: freshness of the tray, celebrities with millions of followers, where the video files live, how stories expire).",
      },
      {
        title: "Compare with a model answer",
        body: "Here's one good brief. Compare it with yours: where did you choose differently, and can you defend your choice?",
        code: MODEL_ANSWER,
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "In the model brief, about how many tray reads per second happen on average?",
        options: ["About 25", "About 1,200", "About 100,000", "About 10"],
        answer: 1,
        explain: "10M users × 10 opens a day = 100M a day; ÷ 86,400 s ≈ 1,160 per second.",
      },
      {
        id: "s2",
        prompt: "Why does the model brief accept followers seeing a new story a few seconds late?",
        options: [
          "It's impossible to do better",
          "That freshness costs little to give up, and it buys speed and availability for a read-heavy feature",
          "Stories are unimportant",
          "The database is slow",
        ],
        answer: 1,
        explain: "Eventual consistency is a deliberate trade for a 50:1 read-heavy tray.",
      },
      {
        id: "s3",
        prompt: "Why does the model brief treat celebrities differently?",
        options: [
          "They pay more",
          "Pushing one celebrity story into millions of followers' trays at write time is too expensive, so their stories are merged in at read time",
          "Celebrities can't post videos",
          "Their stories never expire",
        ],
        answer: 1,
        explain: "Fan-out on write works for most users but explodes for accounts with millions of followers.",
      },
    ],
  },
};
