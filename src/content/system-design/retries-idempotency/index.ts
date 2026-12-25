import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run on Node 26 before shipping. Without a key one payment made 2 ledger entries;
// with a key the retries got 409, then the saved answer, and the ledger got 1 entry.
const PAYMENTS_JS = `// payments.js: a pretend payment API on port 4000 that sometimes answers too slowly
const http = require("http");

const charges = []; // the "bank ledger"
const keys = new Map(); // idempotency key -> { status: "processing" | "done", response }
let requests = 0;

http
  .createServer((req, res) => {
    if (req.url === "/ledger") return res.end(JSON.stringify(charges, null, 1) + "\\n");
    if (req.method !== "POST" || req.url !== "/charge") {
      res.writeHead(404);
      return res.end();
    }
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      requests++;
      const n = requests;
      const send = (status, text) => {
        res.writeHead(status);
        res.end(text + "\\n");
      };
      const key = req.headers["idempotency-key"];

      if (key && keys.has(key)) {
        const saved = keys.get(key);
        if (saved.status === "processing") {
          console.log(\`#\${n} key \${key.slice(0, 8)}: still processing -> 409\`);
          return send(409, "in progress, try again later");
        }
        console.log(\`#\${n} key \${key.slice(0, 8)}: already done -> replaying the saved answer\`);
        return send(200, saved.response);
      }

      if (key) keys.set(key, { status: "processing" });
      const { amount } = JSON.parse(body);
      charges.push({ amount, at: new Date().toISOString() });
      const response = \`charged \${amount} (ledger entry #\${charges.length})\`;
      const slow = n % 2 === 1; // every other new charge answers after 2 s
      console.log(\`#\${n} charged \${amount}\${slow ? ", answering slowly..." : ""}\`);
      setTimeout(() => {
        if (key) keys.set(key, { status: "done", response });
        send(200, response);
      }, slow ? 2000 : 50);
    });
  })
  .listen(4000, () => console.log("Payment API on http://localhost:4000"));`;

const PAY_JS = `// pay.js: charge 250 with a 1-second timeout, retrying with backoff
// usage: node pay.js          (no idempotency key)
//        node pay.js --key    (the same idempotency key on every attempt)
const crypto = require("crypto");

const useKey = process.argv.includes("--key");
const key = crypto.randomUUID(); // ONE key per payment, made before the first attempt
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

(async () => {
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const res = await fetch("http://localhost:4000/charge", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(useKey ? { "Idempotency-Key": key } : {}) },
        body: JSON.stringify({ amount: 250 }),
        signal: AbortSignal.timeout(1000), // give up on this attempt after 1 s
      });
      console.log(\`attempt \${attempt}: \${res.status} \${(await res.text()).trim()}\`);
      if (res.ok) return;
    } catch (err) {
      console.log(\`attempt \${attempt}: no answer within 1 s (\${err.name})\`);
    }
    const wait = 300 * 2 ** (attempt - 1) + Math.random() * 200; // exponential backoff + jitter
    console.log(\`  waiting \${Math.round(wait)} ms before retrying\`);
    await sleep(wait);
  }
  console.log("giving up");
})();`;

export const retriesIdempotency: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Why does every network call need a timeout?",
        options: ["To make calls faster", "Without one, a hanging dependency can tie up the caller forever and spread the failure", "Timeouts encrypt the call", "Servers require them"],
        answer: 1,
        explain: "A timeout turns an endless wait into a clear failure the caller can handle.",
      },
      {
        id: "k2",
        prompt: "Why add backoff and jitter to retries?",
        options: ["To retry faster", "So retries don't pile extra load on a struggling service all at the same moment", "To skip the timeout", "Because the protocol requires it"],
        answer: 1,
        explain: "Waiting longer each time, with randomness, spreads retries out and lets the service recover.",
      },
      {
        id: "k3",
        prompt: "What does an idempotency key let the server do?",
        options: ["Process requests faster", "Recognise a repeat of an operation it already did and return the saved result instead of doing it again", "Encrypt the payment", "Skip authentication"],
        answer: 1,
        explain: "Same key means same operation, so the side effect happens once no matter how many attempts arrive.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "With no timeouts, what happens to callers during the hiccup?",
        options: ["They get errors quickly", "They wait longer and longer as the backlog grows", "They're served normally", "They switch to another service"],
        answer: 1,
        explain: "Nothing gives up, so the queue and every caller's wait keep growing.",
      },
      {
        id: "c2",
        prompt: "Callers retry instantly, up to 3 times. What happens to the load right when the service struggles?",
        options: ["It drops", "It jumps far above what the service can handle, and the overload outlasts the hiccup", "It stays at 8 calls per second", "It doubles, then goes back to normal immediately"],
        answer: 1,
        explain: "Every timeout spawns more calls, keeping the service drowning: a retry storm.",
      },
      {
        id: "c3",
        prompt: "Why do retries cause duplicate charges without idempotency keys?",
        options: ["Retries contain a bug", "The service often processed the timed-out attempt later, so the retry charged again", "Keys make payments slower", "The bank charges twice on purpose"],
        answer: 1,
        explain: "A timeout doesn't mean the work didn't happen.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Run a pretend payment API that sometimes answers too slowly, then pay with a client that times out and retries, first without and then with an idempotency key. You need Node.js, curl and two terminals. On Windows PowerShell, type curl.exe. Takes about 15 minutes.",
    steps: [
      {
        title: "Start the payment API",
        body: "Make a new folder and save this as payments.js. It charges whatever you ask, keeps a ledger, and answers every other new charge slowly (after 2 seconds). It also supports idempotency keys. Run it in terminal 1 and leave it running.",
        code: `${PAYMENTS_JS}\n\n# terminal 1:\nnode payments.js`,
      },
      {
        title: "Save the client",
        body: "Save this as pay.js. It charges 250, gives up on an attempt after 1 second, and retries with exponential backoff and jitter. With --key it creates one idempotency key and sends it on every attempt.",
        code: PAY_JS,
      },
      {
        title: "Pay without a key",
        body: "In terminal 2, pay once, then look at the ledger. Also read what terminal 1 printed.",
        code: "node pay.js\n\n# Windows PowerShell\ncurl.exe -s http://localhost:4000/ledger\n\n# macOS / Linux\ncurl -s http://localhost:4000/ledger",
      },
      {
        title: "Restart the API, then pay with a key",
        body: "Stop payments.js (Ctrl+C) and start it again so the ledger is empty. Then pay with a key and check the ledger and terminal 1 again.",
        code: "# terminal 1\nnode payments.js\n\n# terminal 2\nnode pay.js --key\ncurl.exe -s http://localhost:4000/ledger",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "Without a key, how many ledger entries did one payment create?",
        options: ["None", "One", "Two: the timed-out attempt was charged too", "Five"],
        answer: 2,
        explain: "The first attempt was charged but answered after the client had given up, so the retry charged again.",
      },
      {
        id: "s2",
        prompt: "With a key, what did the server answer the second attempt?",
        options: ["200 charged 250", "409 in progress, try again later", "404", "Nothing, it crashed"],
        answer: 1,
        explain: "The first attempt with that key was still being processed, so the server refused to start it again.",
      },
      {
        id: "s3",
        prompt: "With a key, how did it end?",
        options: [
          "Two ledger entries",
          "One ledger entry: a later attempt got the saved answer (the server printed 'replaying the saved answer')",
          "The client gave up with no charge",
          "Three ledger entries",
        ],
        answer: 1,
        explain: "Same key, same payment: charged once, answered as often as asked.",
      },
    ],
  },
};
