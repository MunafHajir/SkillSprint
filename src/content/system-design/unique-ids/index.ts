import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run on Node 26 before shipping. Output: counters 100000 duplicates,
// UUID v4 0 duplicates and not sortable, snowflake 0 duplicates and sortable to the ms.
const IDS_JS = `// ids.js: three ways for two servers to create photo IDs at the same time
const crypto = require("crypto");

const N = 100_000; // IDs per server

// 1) each server keeps its own auto-increment counter
function counters() {
  const ids = [];
  for (const server of [1, 2]) {
    let next = 1;
    for (let i = 0; i < N; i++) ids.push(next++);
  }
  return ids;
}

// 2) random UUIDs (version 4)
function uuids() {
  return Array.from({ length: 2 * N }, () => crypto.randomUUID());
}

// 3) Snowflake-style: 41 bits of time | 10 bits of machine id | 12 bits of sequence
const EPOCH = 1_700_000_000_000n; // our own "time zero", in ms
function snowflakeMaker(machine) {
  let lastMs = -1n;
  let seq = 0n;
  return () => {
    let now = BigInt(Date.now());
    if (now === lastMs) {
      seq = (seq + 1n) & 4095n; // up to 4096 IDs per ms per machine
      if (seq === 0n) while (now <= lastMs) now = BigInt(Date.now()); // wait for the next ms
    } else {
      seq = 0n;
    }
    lastMs = now;
    return ((now - EPOCH) << 22n) | (BigInt(machine) << 12n) | seq;
  };
}
function snowflakes() {
  const a = snowflakeMaker(1);
  const b = snowflakeMaker(2);
  const ids = [];
  for (let i = 0; i < N; i++) ids.push(a(), b()); // both servers busy at the same time
  return ids;
}

function report(name, ids, timeOf) {
  const duplicates = ids.length - new Set(ids.map(String)).size;
  // can we sort these IDs by when they were made? (we created them in time order)
  const sortable = timeOf ? ids.every((id, i) => i === 0 || timeOf(ids[i - 1]) <= timeOf(id)) : false;
  console.log(\`\${name.padEnd(10)} duplicates: \${String(duplicates).padStart(6)}   sortable by time: \${sortable ? "yes, to the ms" : "no"}   example: \${ids[ids.length - 1]}\`);
}

report("counters", counters());
report("UUID v4", uuids());
report("snowflake", snowflakes(), (id) => id >> 22n);

// take one snowflake apart
const id = snowflakeMaker(7)();
const ms = (id >> 22n) + EPOCH;
console.log(\`\\nsnowflake \${id} = created \${new Date(Number(ms)).toISOString()}, machine \${(id >> 12n) & 1023n}, sequence \${id & 4095n}\`);`;

export const uniqueIds: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Why do separate auto-increment counters break when photos are created on several shards?",
        options: ["Counters are slow", "Each shard starts its own count, so the same number gets used more than once", "Counters can't go above 1,000", "Databases forbid counters on shards"],
        answer: 1,
        explain: "Shard 1 and shard 2 both hand out 1001, and now two photos share an ID.",
      },
      {
        id: "k2",
        prompt: "What's the main downside of a central ticket server?",
        options: ["IDs might repeat", "Every create needs an extra trip to it, and if it's down nobody can create anything", "IDs are 128 bits long", "IDs can't be sorted"],
        answer: 1,
        explain: "It's simple and ordered, but it's a bottleneck and a single point of failure.",
      },
      {
        id: "k3",
        prompt: "Why does a Snowflake ID put the timestamp in its highest bits?",
        options: ["To make it shorter", "So later IDs are bigger numbers, making IDs roughly sortable by creation time", "To hide the machine number", "Because time is the most random part"],
        answer: 1,
        explain: "Sort by ID and you've roughly sorted by time, which is handy for feeds and pagination.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Three servers, each with its own counter starting at 1001. Predict the photos table.",
        options: ["All IDs are different", "The same IDs appear up to three times", "Only server 1 can save photos", "IDs skip every other number"],
        answer: 1,
        explain: "Each server hands out 1001, 1002… independently.",
      },
      {
        id: "c2",
        prompt: "The ticket server goes down. What happens to new photos?",
        options: ["They get UUIDs instead", "None can be saved, even though the app servers are fine", "They're saved without an ID", "Server 1 takes over automatically"],
        answer: 1,
        explain: "Every create depends on that one machine.",
      },
      {
        id: "c3",
        prompt: "Switch to UUIDs. What do you give up compared with Snowflake IDs?",
        options: ["Uniqueness", "Sorting by creation time and a compact 64-bit size", "The ability to create IDs without coordination", "Nothing"],
        answer: 1,
        explain: "Random v4 UUIDs are unique and need no coordination, but they're 128 bits and in random order.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Generate 200,000 IDs from two pretend servers in three different ways, count the duplicates, and take a Snowflake ID apart. You need Node.js and one terminal. Takes about 10 minutes.",
    steps: [
      {
        title: "Save the experiment",
        body: "Make a new folder and save this as ids.js. Read the three ID makers: per-server counters, random UUIDs, and a Snowflake-style maker that packs time, machine and sequence into one 64-bit BigInt.",
        code: IDS_JS,
      },
      {
        title: "Run it",
        body: "Each method makes 100,000 IDs for each of two servers. Read the duplicates and the sortable-by-time column for each line.",
        code: "node ids.js",
      },
      {
        title: "Read the last line",
        body: "The script takes one Snowflake ID apart. Check the creation time against your clock, and the machine number against the code (snowflakeMaker(7)).",
        code: "node ids.js",
      },
      {
        title: "Give two servers the same machine number",
        body: "In snowflakes(), change snowflakeMaker(2) to snowflakeMaker(1), so both servers think they're machine 1. Run it again and look at the snowflake duplicates.",
        code: "node ids.js",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "How many duplicates did the per-server counters produce?",
        options: ["0", "About 100", "100,000: every ID was used by both servers", "Exactly 2"],
        answer: 2,
        explain: "Both servers counted 1, 2, 3… so every single number appeared twice.",
      },
      {
        id: "s2",
        prompt: "Which method had 0 duplicates and was also sortable by time?",
        options: ["Counters", "UUID v4", "Snowflake", "None of them"],
        answer: 2,
        explain: "UUIDs had no duplicates too, but random UUIDs have no time inside, so they can't be sorted by creation time.",
      },
      {
        id: "s3",
        prompt: "After giving both servers machine number 1, what happened to the snowflake duplicates?",
        options: ["Still 0", "Many duplicates appeared", "The script crashed", "Only the sequence changed"],
        answer: 1,
        explain: "Two machines with the same number in the same millisecond produce the same IDs. Unique machine numbers are what make Snowflake safe.",
      },
    ],
  },
};
