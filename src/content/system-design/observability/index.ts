import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run on Node 26 before shipping: requests 5 and 10 took ~850 ms; trace.js on the
// slowest showed gateway 841 ms, photos 808 ms, users 28 ms.
const SERVICES_JS = `// services.js: three tiny Snip services that log every request as one JSON line
// gateway :7301  ->  users :7302  and  photos :7303
const http = require("http");
const fs = require("fs");
const crypto = require("crypto");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let photoCalls = 0;

function log(entry) {
  const line = JSON.stringify({ time: new Date().toISOString(), ...entry });
  fs.appendFileSync("logs.jsonl", line + "\\n"); // structured logs: one JSON object per line
  console.log(line);
}

function service(name, port, handler) {
  http
    .createServer(async (req, res) => {
      const requestId = req.headers["x-request-id"] || crypto.randomUUID().slice(0, 8); // made once, at the edge
      const started = Date.now();
      const body = await handler(requestId);
      log({ service: name, requestId, path: req.url, ms: Date.now() - started });
      res.setHeader("x-request-id", requestId);
      res.end(body);
    })
    .listen(port, () => console.log(\`\${name} on http://localhost:\${port}\`));
}

const call = (port, path, requestId) =>
  fetch(\`http://localhost:\${port}\${path}\`, { headers: { "x-request-id": requestId } }).then((r) => r.text());

service("gateway", 7301, async (id) => {
  const [user, photos] = [await call(7302, "/users/7", id), await call(7303, "/photos?user=7", id)];
  return \`feed for \${user}: \${photos}\\n\`;
});

service("users", 7302, async () => {
  await sleep(20);
  return "Mo";
});

service("photos", 7303, async () => {
  photoCalls++;
  await sleep(photoCalls % 5 === 0 ? 800 : 40); // every 5th call hits a slow disk
  return "3 photos";
});`;

const LOAD_JS = `// load.js: ask the gateway for the feed 10 times and show how long each took
(async () => {
  for (let i = 1; i <= 10; i++) {
    const started = Date.now();
    const res = await fetch("http://localhost:7301/feed");
    await res.text();
    console.log(\`request \${i}: \${Date.now() - started} ms  (request id \${res.headers.get("x-request-id")})\`);
  }
})();`;

const TRACE_JS = `// trace.js: show every log line for one request id, slowest first
// usage: node trace.js <request id>
const fs = require("fs");

const id = process.argv[2];
const spans = fs
  .readFileSync("logs.jsonl", "utf8")
  .trim()
  .split("\\n")
  .map((line) => JSON.parse(line))
  .filter((entry) => entry.requestId === id)
  .sort((a, b) => b.ms - a.ms);

if (!spans.length) console.log(\`no log lines for request \${id}\`);
for (const s of spans) console.log(\`\${s.service.padEnd(8)} \${String(s.ms).padStart(5)} ms  \${"█".repeat(Math.ceil(s.ms / 25))}  \${s.path}\`);`;

export const observability: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Why measure latency with p95/p99 rather than only the average?",
        options: ["Percentiles are cheaper", "Averages hide the slow tail that some users hit regularly", "Averages are always wrong", "Dashboards can't show averages"],
        answer: 1,
        explain: "An average of 90 ms can hide 1 in 100 requests taking 900 ms.",
      },
      {
        id: "k2",
        prompt: "What makes logs from many services useful for one slow request?",
        options: ["Writing more of them", "A request ID created at the edge and included in every service's log lines", "Colours in the terminal", "Logging only errors"],
        answer: 1,
        explain: "The shared ID lets you pull out exactly the lines that belong to one request.",
      },
      {
        id: "k3",
        prompt: "What does a distributed trace show?",
        options: ["CPU usage per server", "Each step of one request across services, with timings, as a waterfall", "All logs for an hour", "Error counts per minute"],
        answer: 1,
        explain: "It shows where the time went for a single request.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "During the incident, the average rises from about 90 to 130 ms. What does p99 do?",
        options: ["Stays the same", "Jumps to around 900 ms", "Drops", "Matches the average"],
        answer: 1,
        explain: "The slowest requests got ten times slower; the average barely showed it.",
      },
      {
        id: "c2",
        prompt: "Without request IDs, why can't you find Mo's slow photo call in the logs?",
        options: ["The photo service doesn't log", "Lines from many concurrent requests are mixed and nothing links them", "Logs are deleted", "The gateway hides it"],
        answer: 1,
        explain: "Two photo calls look the same unless each line says which request it belonged to.",
      },
      {
        id: "c3",
        prompt: "In the trace, which span explains the 861 ms?",
        options: ["auth check token", "users GET /users/7", "the database query inside photos (780 ms)", "resize urls"],
        answer: 2,
        explain: "The gateway and photos spans are long only because they wait for that query.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Run three tiny services that write structured JSON logs with a shared request ID, send some traffic, then rebuild the trace of the slowest request from the logs. You need Node.js and two terminals in the same folder. Takes about 15 minutes.",
    steps: [
      {
        title: "Start the services",
        body: "Make a new folder, save this as services.js and run it in terminal 1. The gateway (7301) calls users (7302) and photos (7303). Every service logs one JSON line per request to logs.jsonl, with the same requestId. Every 5th photos call is slow.",
        code: `${SERVICES_JS}\n\n# terminal 1:\nnode services.js`,
      },
      {
        title: "Send traffic",
        body: "Save this as load.js and run it in terminal 2. Note which requests were slow and copy the request ID of the slowest one.",
        code: `${LOAD_JS}\n\n# terminal 2:\nnode load.js`,
      },
      {
        title: "Look at the raw logs",
        body: "Open logs.jsonl in your editor. Try to find, by eye, which photos line belongs to the slow request. With request IDs it's easy; imagine it without them.",
      },
      {
        title: "Rebuild the trace",
        body: "Save this as trace.js and run it with the slow request's ID. It collects that request's lines from every service and shows them slowest first.",
        code: `${TRACE_JS}\n\n# then (use your own id):\nnode trace.js a3b905a2`,
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "In load.js's output, which requests were slow?",
        options: ["All of them", "Every 5th request (about 850 ms instead of about 80 ms)", "Only the first", "None"],
        answer: 1,
        explain: "Every 5th photos call hits the slow path. (The first request can also be a bit slower while things warm up.)",
      },
      {
        id: "s2",
        prompt: "What did trace.js show for the slowest request?",
        options: ["users was slow", "photos took around 800 ms, and the gateway was slow only because it waited for photos", "The gateway itself was slow", "No lines were found"],
        answer: 1,
        explain: "The gateway's time includes its calls; photos is where the time was actually spent.",
      },
      {
        id: "s3",
        prompt: "Why does every service use the same requestId for one request?",
        options: ["To save memory", "The gateway creates it once and passes it on in the x-request-id header, so all lines can be linked", "Each service picks its own randomly", "Because they share a database"],
        answer: 1,
        explain: "Propagating one ID through every call is what turns scattered logs into a trace.",
      },
    ],
  },
};
