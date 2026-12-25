import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run on Node 26 before shipping: after /break, 3 calls took ~500 ms, then the breaker
// opened and the feed answered in 0 ms with a fallback; a half-open trial failed while still broken;
// after /fix the next trial closed it.
const RECS_JS = `// recs.js: a recommendations service on port 7100 that you can break and fix
const http = require("http");

let broken = false;

http
  .createServer((req, res) => {
    if (req.url === "/break") {
      broken = true;
      return res.end("recs: now slow and failing\\n");
    }
    if (req.url === "/fix") {
      broken = false;
      return res.end("recs: healthy again\\n");
    }
    if (broken) return setTimeout(() => res.end("too late"), 3000); // hangs for 3 s
    setTimeout(() => res.end(JSON.stringify(["sunset.jpg", "cat.jpg"])), 30);
  })
  .listen(7100, () => console.log("Recommendations service on http://localhost:7100"));`;

const APP_JS = `// app.js: Snip's feed on port 7200; it calls recs through a circuit breaker
const http = require("http");

const breaker = { state: "CLOSED", failures: 0, openedAt: 0 };
const FAIL_LIMIT = 3; // open after 3 failures in a row
const COOL_OFF_MS = 5000; // stay open this long, then let one trial call through

async function getRecs() {
  if (breaker.state === "OPEN") {
    if (Date.now() - breaker.openedAt < COOL_OFF_MS) throw new Error("breaker open: not even trying");
    breaker.state = "HALF_OPEN"; // cool-off over: allow one trial request
  }
  try {
    const res = await fetch("http://localhost:7100/recs", { signal: AbortSignal.timeout(500) });
    const recs = await res.json();
    breaker.state = "CLOSED";
    breaker.failures = 0;
    return recs;
  } catch (err) {
    breaker.failures++;
    if (breaker.state === "HALF_OPEN" || breaker.failures >= FAIL_LIMIT) {
      breaker.state = "OPEN";
      breaker.openedAt = Date.now();
    }
    throw err;
  }
}

http
  .createServer(async (req, res) => {
    const started = Date.now();
    let recs;
    try {
      recs = await getRecs();
    } catch {
      recs = ["(popular photos)"]; // fallback: the feed still works without personal picks
    }
    res.end(\`feed + \${recs.join(", ")} | breaker \${breaker.state} | \${Date.now() - started} ms\\n\`);
  })
  .listen(7200, () => console.log("Snip feed on http://localhost:7200"));`;

const LOAD_JS = `// load.js: ask for the feed every 300 ms and print each answer with the time
const t0 = Date.now();
setInterval(async () => {
  const text = await (await fetch("http://localhost:7200/feed")).text();
  console.log(\`\${((Date.now() - t0) / 1000).toFixed(1).padStart(5)} s  \${text.trim()}\`);
}, 300);`;

export const circuitBreakers: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What is a cascading failure?",
        options: ["A server restarting", "Trouble in one dependency spreading to the services that call it, and to theirs", "A failed deploy", "Two databases disagreeing"],
        answer: 1,
        explain: "Callers waiting on a slow dependency run out of workers and fail too.",
      },
      {
        id: "k2",
        prompt: "What does an OPEN circuit breaker do?",
        options: ["Calls the dependency twice", "Fails calls immediately without trying, so a fallback can be used", "Retries forever", "Restarts the dependency"],
        answer: 1,
        explain: "It stops wasting time and workers on something that's known to be broken.",
      },
      {
        id: "k3",
        prompt: "What's the idea behind bulkheads?",
        options: ["One big shared pool of workers", "Separate limited pools per dependency, so one slow dependency can't use up everything", "Faster timeouts", "Fewer servers"],
        answer: 1,
        explain: "Like compartments in a ship: a leak floods one, not all.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "No protection, and recommendations starts hanging for 1 s per call. Predict what happens to the feed.",
        options: ["Nothing changes", "All workers get stuck waiting, requests pile up and the whole feed fails", "Only recommendations disappear", "Photos stop working"],
        answer: 1,
        explain: "Every request holds a worker for the full timeout, so capacity collapses.",
      },
      {
        id: "c2",
        prompt: "With the breaker open, what happens to a feed request?",
        options: ["It waits for recommendations", "It skips recommendations and uses the fallback instantly", "It fails", "It's queued"],
        answer: 1,
        explain: "Fast, slightly less personal, but working.",
      },
      {
        id: "c3",
        prompt: "With bulkheads only (4 photo workers, 2 recs workers), why does the feed keep working?",
        options: ["Recommendations gets faster", "The slow service can only trap its own 2 workers; photos always has its 4", "The breaker opens", "Requests skip photos"],
        answer: 1,
        explain: "Separate pools contain the damage to the part that's broken.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Build a circuit breaker in about 30 lines of Node.js, break the service it protects, and watch it trip, fail fast with a fallback, test with a half-open trial, and close again. You need Node.js, curl and four terminals in the same folder. On Windows PowerShell, type curl.exe. Takes about 20 minutes.",
    steps: [
      {
        title: "Start the recommendations service",
        body: "Make a new folder, save this as recs.js and run it in terminal 1. /break makes it hang for 3 seconds per call; /fix makes it healthy again.",
        code: `${RECS_JS}\n\n# terminal 1:\nnode recs.js`,
      },
      {
        title: "Start the feed, with a breaker",
        body: "Save this as app.js and run it in terminal 2. Read getRecs(): a 500 ms timeout, then CLOSED → OPEN after 3 failures, a 5-second cool-off, then one HALF_OPEN trial.",
        code: `${APP_JS}\n\n# terminal 2:\nnode app.js`,
      },
      {
        title: "Put some load on it",
        body: "Save this as load.js and run it in terminal 3. It asks for the feed every 300 ms and prints each answer, the breaker state and the time taken.",
        code: `${LOAD_JS}\n\n# terminal 3:\nnode load.js`,
      },
      {
        title: "Break the service",
        body: "In terminal 4, break recommendations and watch terminal 3 for about 10 seconds.",
        code: "curl.exe http://localhost:7100/break",
      },
      {
        title: "Fix it",
        body: "Fix recommendations and keep watching terminal 3 until the breaker changes state.",
        code: "curl.exe http://localhost:7100/fix",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "Right after /break, how long did the first few feed requests take?",
        options: ["About 0 ms", "About 500 ms each (the timeout), with the fallback picks", "About 3 seconds", "They failed with errors"],
        answer: 1,
        explain: "Each call waited for the 500 ms timeout, then the feed used popular photos.",
      },
      {
        id: "s2",
        prompt: "After 3 failures, what did the feed requests show?",
        options: ["breaker CLOSED, 500 ms", "breaker OPEN and about 0 ms: no call attempted, fallback used", "An error page", "breaker HALF_OPEN for every request"],
        answer: 1,
        explain: "The open breaker fails fast, so the feed answers instantly.",
      },
      {
        id: "s3",
        prompt: "What happened after you ran /fix?",
        options: ["The breaker closed instantly", "Within the next cool-off, a trial call succeeded and the breaker went back to CLOSED with real recommendations", "Nothing, it stayed open forever", "The feed crashed"],
        answer: 1,
        explain: "The half-open trial is how the breaker discovers the service has recovered.",
      },
    ],
  },
};
