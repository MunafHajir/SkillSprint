import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run on Node 26 before shipping. Output: hash % N moved 80%, ring (1 point)
// moved 17% but split 3823/4089/1655/305/128, ring (100 points) moved 20% and split ~1700-2300.
const RING_JS = `// ring.js: where do 10,000 keys live, and how many move when a 5th server joins?
const crypto = require("crypto");

// a hash that turns any text into a number between 0 and 2^32
const hash = (text) => crypto.createHash("md5").update(text).digest().readUInt32BE(0);

const keys = Array.from({ length: 10_000 }, (_, i) => \`photo:\${i}\`);

// 1) the simple way: hash(key) % N
const modulo = (servers) => (key) => servers[hash(key) % servers.length];

// 2) consistent hashing: servers sit on a ring; a key belongs to the next server clockwise
function ring(servers, vnodes) {
  const points = [];
  for (const s of servers) for (let v = 0; v < vnodes; v++) points.push({ at: hash(\`\${s}#\${v}\`), server: s });
  points.sort((a, b) => a.at - b.at);
  return (key) => {
    const h = hash(key);
    const p = points.find((p) => p.at >= h) || points[0]; // wrap around the ring
    return p.server;
  };
}

function compare(name, makeLookup) {
  const before = makeLookup(["A", "B", "C", "D"]);
  const after = makeLookup(["A", "B", "C", "D", "E"]);
  const moved = keys.filter((k) => before(k) !== after(k)).length;
  const counts = {};
  for (const k of keys) counts[after(k)] = (counts[after(k)] || 0) + 1;
  console.log(\`\${name.padEnd(28)} moved \${String(moved).padStart(5)} keys (\${((moved / keys.length) * 100).toFixed(0)}%)   keys per server: \${Object.values(counts).join(" / ")}\`);
}

compare("hash % N", modulo);
compare("ring, 1 point per server", (s) => ring(s, 1));
compare("ring, 100 points per server", (s) => ring(s, 100));`;

export const consistentHashing: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Why is hash(key) % N a problem when you add a server?",
        options: ["It's slow to compute", "Changing N changes the answer for most keys, so most of them move", "It only works with even numbers", "It can't handle text keys"],
        answer: 1,
        explain: "Going from 4 to 5 servers moves about 80% of keys. For a cache, that's a sudden flood of misses.",
      },
      {
        id: "k2",
        prompt: "On a hash ring, which server owns a key?",
        options: ["The server with the same hash", "The next server clockwise from the key's position", "The server with the fewest keys", "A random server"],
        answer: 1,
        explain: "Each server owns the slice of the ring just before it.",
      },
      {
        id: "k3",
        prompt: "What problem do virtual nodes solve?",
        options: ["Keys moving when a server joins", "Uneven slices, so some servers get far more keys than others", "Servers crashing", "Slow hashing"],
        answer: 1,
        explain: "Many points per server average out the random gaps, so the load evens up.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "On the ring, server E is added. Which photos move?",
        options: ["All of them", "Only the photos in E's new slice, taken from the server after it", "Half of them", "None until a restart"],
        answer: 1,
        explain: "Everything outside E's slice still has the same next-server-clockwise.",
      },
      {
        id: "c2",
        prompt: "With one point per server, why might server C hold three times as many photos as server B?",
        options: ["C is faster", "C's point happens to sit after a large gap on the ring", "B is broken", "Photos prefer C"],
        answer: 1,
        explain: "Random point positions make random slice sizes. Virtual nodes fix it.",
      },
      {
        id: "c3",
        prompt: "With virtual nodes on, where do the photos E takes over come from?",
        options: ["All from one neighbour", "A few from every server, because E's points are spread around the ring", "Only from server A", "From the database"],
        answer: 1,
        explain: "Each of E's points takes a small slice from whichever server came after it.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Write a tiny consistent-hashing ring in Node.js and measure how many of 10,000 keys move when a fifth server joins, with and without virtual nodes. You need Node.js and one terminal. Takes about 10 minutes.",
    steps: [
      {
        title: "Save the experiment",
        body: "Make a new folder and save this as ring.js. Read the two lookup functions: modulo picks hash % N; ring finds the next server point clockwise.",
        code: RING_JS,
      },
      {
        title: "Run it",
        body: "It places 10,000 keys on 4 servers (A–D), adds server E, and prints how many keys moved and how many each server ends up with.",
        code: "node ring.js",
      },
      {
        title: "More points, smoother load",
        body: "Change the last line's 100 to 1000 and run it again. Then try 10. Watch the keys-per-server numbers.",
        code: "node ring.js",
      },
      {
        title: "Remove a server instead",
        body: "In compare(), swap the two server lists so it goes from five servers to four. Run it again: which method moves the fewest keys now?",
        code: "node ring.js",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "Roughly what share of keys moved with hash % N?",
        options: ["About 20%", "About 50%", "About 80%", "None"],
        answer: 2,
        explain: "Going from 4 to 5 servers changes hash % N for about 4 in 5 keys.",
      },
      {
        id: "s2",
        prompt: "The ring with 1 point per server moved few keys. What was wrong with it?",
        options: ["Nothing", "Keys per server were very uneven (some servers had a few hundred, others thousands)", "It crashed", "It moved more keys than modulo"],
        answer: 1,
        explain: "With one point each, slice sizes are random. That's what virtual nodes fix.",
      },
      {
        id: "s3",
        prompt: "With 100 points per server, how did the result look?",
        options: [
          "About 20% moved and every server held roughly 2,000 keys",
          "About 80% moved",
          "Everything landed on server E",
          "No keys moved at all",
        ],
        answer: 0,
        explain: "Few keys move (about 1/5, E's fair share) and the load stays even: the best of both.",
      },
    ],
  },
};
