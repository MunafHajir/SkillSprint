import type { TopicContent } from "@/content/types";
import Scene from "./Scene";

// Lab code below was run on Node 26 before shipping: cache on ≈ 7,400 redirects/s with 1 DB read;
// cache off ≈ 4,600/s with 3,000 DB reads; 30 rapid creates → 19-20 × 200, then 429; redirect is a 302.
const SHORTENER_JS = `// shortener.js: a small URL shortener on port 8100 (Node + built-in SQLite)
//   POST /shorten?url=https://...   -> a short code
//   GET  /<code>                    -> 302 redirect to the long URL
//   GET  /stats                     -> how often we hit the cache vs the database
const http = require("http");
const { DatabaseSync } = require("node:sqlite");

const USE_CACHE = process.env.CACHE !== "0";
const db = new DatabaseSync("links.db");
db.exec("CREATE TABLE IF NOT EXISTS links (id INTEGER PRIMARY KEY, url TEXT NOT NULL, created_at INTEGER)");

// base62: turn the numeric id into a short code like "8q3Kd"
const ALPHABET = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ";
const encode = (n) => { let s = ""; do { s = ALPHABET[n % 62] + s; n = Math.floor(n / 62); } while (n > 0); return s; };
const decode = (s) => [...s].reduce((n, c) => n * 62 + ALPHABET.indexOf(c), 0);

const cache = new Map(); // code -> url (a real system would use Redis with a size limit)
const stats = { redirects: 0, cacheHits: 0, dbReads: 0, created: 0, limited: 0 };
const creates = new Map(); // client -> timestamps of recent creates (simple rate limit)

const insert = db.prepare("INSERT INTO links (url, created_at) VALUES (?, ?)");
const find = db.prepare("SELECT url FROM links WHERE id = ?");

http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");

    if (req.method === "POST" && url.pathname === "/shorten") {
      const client = req.socket.remoteAddress;
      const recent = (creates.get(client) || []).filter((t) => t > Date.now() - 60_000);
      if (recent.length >= 20) { // at most 20 new links per minute per client
        stats.limited++;
        res.writeHead(429, { "Retry-After": "60" });
        return res.end("too many new links, slow down\\n");
      }
      creates.set(client, [...recent, Date.now()]);
      const longUrl = url.searchParams.get("url");
      if (!/^https?:\\/\\//.test(longUrl || "")) { res.writeHead(400); return res.end("give me ?url=https://...\\n"); }
      const { lastInsertRowid } = insert.run(longUrl, Date.now());
      stats.created++;
      return res.end(\`http://localhost:8100/\${encode(Number(lastInsertRowid) + 100_000)}\\n\`); // offset: codes don't start at "1"
    }

    if (url.pathname === "/stats") return res.end(JSON.stringify(stats) + "\\n");

    const code = url.pathname.slice(1);
    stats.redirects++;
    let target = USE_CACHE ? cache.get(code) : undefined;
    if (target) stats.cacheHits++;
    else {
      stats.dbReads++;
      target = find.get(decode(code) - 100_000)?.url; // primary-key lookup: uses the index
      if (target && USE_CACHE) cache.set(code, target);
    }
    if (!target) { res.writeHead(404); return res.end("no such link\\n"); }
    res.writeHead(302, { Location: target }); // 302 so every click still reaches us (for counting)
    res.end();
  })
  .listen(8100, () => console.log(\`Shortener on http://localhost:8100 (cache \${USE_CACHE ? "on" : "off"})\`));`;

const BENCH_JS = `// bench.js: create one short link, then follow it 3,000 times (10 at a time) and time it
(async () => {
  const res = await fetch("http://localhost:8100/shorten?url=https://snip.example/photos/42", { method: "POST" });
  const short = (await res.text()).trim();
  console.log("short link:", short);

  const started = Date.now();
  for (let batch = 0; batch < 300; batch++) {
    await Promise.all(Array.from({ length: 10 }, () => fetch(short, { redirect: "manual" })));
  }
  const ms = Date.now() - started;
  console.log(\`3,000 redirects in \${ms} ms  ->  \${Math.round(3000 / (ms / 1000))} redirects/s\`);
  console.log("stats:", await (await fetch("http://localhost:8100/stats")).text());
})();`;

const SPAM_JS = `// spam.js: try to create 30 links as fast as possible
(async () => {
  const codes = {};
  for (let i = 0; i < 30; i++) {
    const res = await fetch(\`http://localhost:8100/shorten?url=https://spam.example/\${i}\`, { method: "POST" });
    codes[res.status] = (codes[res.status] || 0) + 1;
  }
  console.log("status codes:", codes);
})();`;

export const urlShortener: TopicContent = {
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Why does the design put a cache in front of the database?",
        options: ["Writes are slow", "Redirects outnumber creates about 100 to 1, and popular links get hit again and again", "The database can't store URLs", "To generate IDs"],
        answer: 1,
        explain: "A read-heavy hot path with popular keys is exactly what caches are for.",
      },
      {
        id: "c2",
        prompt: "How does the short code relate to the link's ID?",
        options: ["It's a random string stored separately", "It's the numeric ID written in base62", "It's a hash of the URL", "It's the user's name"],
        answer: 1,
        explain: "Base62 makes the number short; decoding it gives the primary key for a fast lookup.",
      },
      {
        id: "c3",
        prompt: "Why count clicks through a queue instead of updating the database on each redirect?",
        options: ["Queues are free", "So the redirect stays fast; the counting happens later in batches", "Databases can't count", "To keep counts secret"],
        answer: 1,
        explain: "Keep slow, non-urgent work off the hot path.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Build a working URL shortener with Node's built-in SQLite: base62 codes, 302 redirects, an in-memory cache and a rate limit on creating links. Then benchmark it with and without the cache. You need Node.js 24 or newer, curl and two terminals. On Windows PowerShell, type curl.exe. Takes about 25 minutes.",
    steps: [
      {
        title: "Build the shortener",
        body: "Make a new folder and save this as shortener.js. Read it top to bottom: the base62 encode/decode, the create endpoint with its rate limit, and the redirect with its cache. Run it in terminal 1.",
        code: `${SHORTENER_JS}\n\n# terminal 1:\nnode shortener.js`,
      },
      {
        title: "Try it by hand",
        body: "In terminal 2, create a link, then follow it without letting curl jump to the destination (-i shows the response headers).",
        code: "curl.exe -X POST \"http://localhost:8100/shorten?url=https://example.com/hello\"\n# then, with the code it printed:\ncurl.exe -i http://localhost:8100/q0V",
      },
      {
        title: "Benchmark with the cache",
        body: "Save this as bench.js and run it. It creates one link and follows it 3,000 times, 10 at a time.",
        code: `${BENCH_JS}\n\n# terminal 2:\nnode bench.js`,
      },
      {
        title: "Benchmark without the cache",
        body: "Stop shortener.js (Ctrl+C), start it again with the cache turned off, and run bench.js again. Compare redirects per second and the stats line.",
        code: "# Windows PowerShell (terminal 1)\n$env:CACHE = \"0\"\nnode shortener.js\n\n# macOS / Linux (terminal 1)\nCACHE=0 node shortener.js\n\n# terminal 2\nnode bench.js",
      },
      {
        title: "Try to spam it",
        body: "Save this as spam.js and run it: it tries to create 30 links as fast as it can.",
        code: `${SPAM_JS}\n\n# terminal 2:\nnode spam.js`,
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "What did curl -i show for the short link?",
        options: ["200 OK with the page", "HTTP 302 with a Location header pointing to the long URL", "404 Not Found", "301 Moved Permanently"],
        answer: 1,
        explain: "The shortener only answers with where to go; the browser follows the Location header.",
      },
      {
        id: "s2",
        prompt: "With the cache on, how many database reads did 3,000 redirects need?",
        options: ["3,000", "1,500", "About 1", "0"],
        answer: 2,
        explain: "The first redirect read the row; every other one was a cache hit. With the cache off, all 3,000 hit the database.",
      },
      {
        id: "s3",
        prompt: "What did spam.js report?",
        options: ["30 × 200", "About 20 × 200, then 429s", "30 × 429", "30 × 400"],
        answer: 1,
        explain: "The create endpoint allows 20 new links per minute per client.",
      },
    ],
  },
};
