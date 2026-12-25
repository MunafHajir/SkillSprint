import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run on Node 26 before shipping (port 8090: Node's fetch refuses "unsafe" ports like 6000).
// bot ×20 at once: 5 × 200 then 15 × 429; Mo alongside: 6 × 200; bot at 2/s: 10 × 200.
const API_JS = `// api.js: an API on port 8090 with a token-bucket rate limit per client
const http = require("http");

const CAPACITY = 5; // a client can burst up to 5 requests...
const REFILL_PER_SEC = 2; // ...then gets 2 more every second
const buckets = new Map(); // client -> { tokens, last }

function allow(client) {
  const now = Date.now();
  const b = buckets.get(client) || { tokens: CAPACITY, last: now };
  b.tokens = Math.min(CAPACITY, b.tokens + ((now - b.last) / 1000) * REFILL_PER_SEC); // top up
  b.last = now;
  const ok = b.tokens >= 1;
  if (ok) b.tokens -= 1; // spend one token per request
  buckets.set(client, b);
  return { ok, retryAfter: Math.ceil((1 - b.tokens) / REFILL_PER_SEC) };
}

http
  .createServer((req, res) => {
    const client = req.headers["x-api-key"] || "anonymous";
    const { ok, retryAfter } = allow(client);
    if (!ok) {
      res.writeHead(429, { "Retry-After": String(retryAfter) });
      return res.end(\`429 Too Many Requests: slow down, \${client}\\n\`);
    }
    res.end(\`200 here's your feed, \${client}\\n\`);
  })
  .listen(8090, () => console.log("API on http://localhost:8090 (5 burst, 2/s per client)"));`;

const HAMMER_JS = `// hammer.js: send many requests as one client and count the answers
// usage: node hammer.js <api-key> <how many> <ms between requests>
const [key = "bot", count = "20", gap = "0"] = process.argv.slice(2);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

(async () => {
  const tally = {};
  const codes = [];
  for (let i = 0; i < Number(count); i++) {
    const res = await fetch("http://localhost:8090/feed", { headers: { "x-api-key": key } });
    tally[res.status] = (tally[res.status] || 0) + 1;
    codes.push(res.status);
    await sleep(Number(gap));
  }
  console.log(\`\${key}: \${codes.join(" ")}\`);
  console.log(\`\${key}: \${JSON.stringify(tally)}\`);
})();`;

export const rateLimiting: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What should a server answer when a client goes over its rate limit?",
        options: ["500 Internal Server Error", "429 Too Many Requests, ideally with Retry-After", "200 with empty data", "Nothing at all"],
        answer: 1,
        explain: "429 tells the client exactly what happened; Retry-After tells it when to come back.",
      },
      {
        id: "k2",
        prompt: "Why isn't a single global limit enough on its own?",
        options: ["It's too slow", "One noisy client can use up the whole allowance and lock everyone else out", "It can't count", "Global limits block all bots"],
        answer: 1,
        explain: "Per-client limits keep one client's behaviour from hurting others.",
      },
      {
        id: "k3",
        prompt: "What does a token bucket allow that a strict per-second cap doesn't?",
        options: ["Unlimited requests", "Short bursts up to the bucket size, then a steady refill rate", "Requests without an API key", "Faster servers"],
        answer: 1,
        explain: "Saved-up tokens let a client open an app with a quick burst, but not sustain more than the refill rate.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "With one global limit of 8/s, the bot sends 15/s. What happens to Mo?",
        options: ["Nothing, Mo is fine", "Mo also gets 429s, because the bot uses up the shared allowance", "Mo gets priority", "The servers crash"],
        answer: 1,
        explain: "A shared bucket doesn't know whose requests are whose.",
      },
      {
        id: "c2",
        prompt: "With a token bucket per client (5 tokens, +2/s), Mo sends 4 requests at once after a quiet period. Predict.",
        options: ["All 4 are allowed", "Only 2 are allowed", "All 4 get 429", "Only 1 is allowed"],
        answer: 0,
        explain: "Mo's bucket refilled while idle, so it has enough tokens for the burst.",
      },
      {
        id: "c3",
        prompt: "Fixed window of 5 per second. Why can the edge-timing bot get 10 requests through in a blink?",
        options: ["The limiter is broken", "It sends 5 just before the counter resets and 5 just after", "It uses two API keys", "Fixed windows have no limit"],
        answer: 1,
        explain: "Each window sees only 5, but together they're 10 in a few milliseconds.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Build an API with a per-client token-bucket rate limit, hammer it as a bot, and check that a normal user browsing at the same time isn't affected. You need Node.js and three terminals in the same folder. Takes about 15 minutes.",
    steps: [
      {
        title: "Start the API",
        body: "Make a new folder, save this as api.js and run it in terminal 1. Each client (identified by its x-api-key header) gets a bucket of 5 tokens that refills at 2 per second.",
        code: `${API_JS}\n\n# terminal 1:\nnode api.js`,
      },
      {
        title: "Save the hammer",
        body: "Save this as hammer.js. It sends a number of requests as one client and prints every status code.",
        code: HAMMER_JS,
      },
      {
        title: "Be a bot",
        body: "In terminal 2, send 20 requests as fast as possible.",
        code: "node hammer.js bot 20 0",
      },
      {
        title: "Bot and user at the same time",
        body: "Start the bot again in terminal 2, and immediately start Mo in terminal 3: 6 requests, 600 ms apart. Compare their results.",
        code: "# terminal 2\nnode hammer.js bot 20 0\n\n# terminal 3 (right away)\nnode hammer.js mo 6 600",
      },
      {
        title: "Slow the bot down",
        body: "Wait a few seconds, then send 10 bot requests, 500 ms apart: exactly the refill rate.",
        code: "node hammer.js bot 10 500",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "What did the bot's 20 fast requests return?",
        options: ["20 × 200", "5 × 200, then 429s", "20 × 429", "Alternating 200 and 429"],
        answer: 1,
        explain: "The bucket started full with 5 tokens; after that, requests came far faster than the 2-per-second refill.",
      },
      {
        id: "s2",
        prompt: "While the bot was hammering, what did Mo get?",
        options: ["Mostly 429s", "All 200s", "Errors: the server was down", "Half and half"],
        answer: 1,
        explain: "Mo has a separate bucket, and 6 requests at 600 ms apart never empty it.",
      },
      {
        id: "s3",
        prompt: "When the bot slowed to one request every 500 ms, what happened?",
        options: ["Still mostly 429s", "All 10 succeeded", "The server blocked the bot forever", "Only the first succeeded"],
        answer: 1,
        explain: "Two requests per second exactly matches the refill rate, so tokens never run out.",
      },
    ],
  },
};
