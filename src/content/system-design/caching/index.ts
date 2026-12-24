import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

const SERVER_JS = `// server.js: a product API with a slow "database"
const http = require("http");

const db = { 1: { name: "Coffee", price: 4 }, 2: { name: "Tea", price: 3 } };

// Pretend the database takes 1 second to answer.
function queryDb(id) {
  console.log(\`DB query for product \${id}\`);
  return new Promise((done) => setTimeout(() => done(db[id]), 1000));
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const id = url.searchParams.get("id");
    if (url.pathname === "/product") {
      const product = await queryDb(id);
      res.end(JSON.stringify(product) + "\\n");
    } else res.end("Try /product?id=1\\n");
  })
  .listen(8080, () => console.log("Listening on http://localhost:8080"));`;

const SERVER_CACHE_JS = `// server.js, version 2: remember answers for 10 seconds
const http = require("http");

const db = { 1: { name: "Coffee", price: 4 }, 2: { name: "Tea", price: 3 } };
const cache = new Map(); // id -> { value, expiresAt }
const TTL = 10_000; // 10 seconds

function queryDb(id) {
  console.log(\`DB query for product \${id}\`);
  return new Promise((done) => setTimeout(() => done(db[id]), 1000));
}

async function getProduct(id) {
  const hit = cache.get(id);
  if (hit && hit.expiresAt > Date.now()) {
    console.log(\`Cache hit for product \${id}\`);
    return hit.value;
  }
  const value = await queryDb(id); // miss: ask the database...
  cache.set(id, { value, expiresAt: Date.now() + TTL }); // ...and remember it
  return value;
}

http
  .createServer(async (req, res) => {
    const url = new URL(req.url, "http://localhost");
    const id = url.searchParams.get("id");
    if (url.pathname === "/product") {
      res.end(JSON.stringify(await getProduct(id)) + "\\n");
    } else if (url.pathname === "/set-price") {
      db[id] = { ...db[id], price: Number(url.searchParams.get("price")) };
      // (step 6 goes here)
      res.end(\`Price of product \${id} is now \${db[id].price} in the database\\n\`);
    } else res.end("Try /product?id=1\\n");
  })
  .listen(8080, () => console.log("Listening on http://localhost:8080"));`;

const TIME = 'curl.exe -s -w " %{time_total}s\\n" "http://localhost:8080/product?id=1"';

export const caching: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Your cache has a 90% hit rate and the app gets 1,000 requests per second. How many reach the database?",
        options: ["900 per second", "100 per second", "10 per second", "None"],
        answer: 1,
        explain: "Only misses go to the database: 10% of 1,000.",
      },
      {
        id: "k2",
        prompt: "The cache is full and a new answer arrives. With LRU, what's thrown out?",
        options: ["The newest item", "The item nobody has used for the longest time", "A random item", "The biggest item"],
        answer: 1,
        explain: "Least recently used. Popular items keep getting used, so they stay.",
      },
      {
        id: "k3",
        prompt: "A price changes in the database. Cached answers have a TTL of 5 minutes and nothing deletes them. What can users see?",
        options: [
          "The new price, straight away",
          "The old price, for up to 5 minutes",
          "An error until the cache refreshes",
          "Both prices",
        ],
        answer: 1,
        explain: "The cached copy is stale until it expires. Invalidation (deleting it on change) fixes that.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "The database is overloaded at 18 req/s. You add a cache. Why does latency drop even for requests that miss?",
        options: [
          "Misses are also answered from memory",
          "Hits no longer use the database, so its queue empties and misses don't wait",
          "The cache makes the database's queries faster",
          "It doesn't; only hits get faster",
        ],
        answer: 1,
        explain: "A cache protects the database. Less load means no queue, so even misses are quicker.",
      },
      {
        id: "c2",
        prompt: "A cache that holds only 3 of 12 products still had a decent hit rate. Why?",
        options: [
          "It stores the answers compressed",
          "A few popular products get most of the requests, and LRU keeps those",
          "It predicts which products will be asked for",
          "It shares space with the database",
        ],
        answer: 1,
        explain: "Real traffic is lopsided. Keeping the popular items catches most requests.",
      },
      {
        id: "c3",
        prompt: "Prices change often. Which change stops users seeing old prices without making the cache useless?",
        options: [
          "A longer TTL",
          "A bigger cache",
          "Delete a product from the cache when its price changes",
          "Turn the cache off",
        ],
        answer: 2,
        explain: "Invalidation removes exactly the stale entry; everything else stays cached.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Put a cache in front of a slow \"database\" in Node.js, time the difference, then catch it serving an old price and fix it. You need Node.js, curl and two terminals. On Windows PowerShell, type curl.exe; on macOS and Linux, plain curl. Takes about 20 minutes.",
    steps: [
      {
        title: "Start a slow product API",
        body: "Make a new folder, save this as server.js and run it. Its \"database\" takes a whole second to answer, so you can feel the difference.",
        code: `${SERVER_JS}\n\n# then:\nnode server.js`,
      },
      {
        title: "Time it",
        body: "In a second terminal, ask for product 1 twice. -w prints how long the request took. Both should take about a second, and the server prints \"DB query\" each time.",
        code: `${TIME}\n${TIME}`,
      },
      {
        title: "Add a cache",
        body: "Stop the server (Ctrl+C) and replace server.js with this version. getProduct() checks the cache first and remembers answers for 10 seconds. It also has a /set-price door to change a price in the database. Start it again.",
        code: `${SERVER_CACHE_JS}\n\n# then:\nnode server.js`,
      },
      {
        title: "Hit and miss",
        body: "Ask for product 1 three times in a row, quickly. Compare the times, and read what the server printed. Then wait 10 seconds and ask once more.",
        code: `${TIME}\n${TIME}\n${TIME}\n\n# wait 10 seconds, then:\n${TIME}`,
      },
      {
        title: "Catch a stale answer",
        body: "Ask for product 1 (so it's cached), change its price to 5, then ask again straight away. Which price do you get?",
        code: `${TIME}\ncurl.exe -s "http://localhost:8080/set-price?id=1&price=5"\n${TIME}`,
      },
      {
        title: "Fix it with invalidation",
        body: "In server.js, replace the line // (step 6 goes here) with the line below, so a price change also deletes the cached copy. Restart the server and repeat the previous step (use a new price, like 6).",
        code: "cache.delete(id); // forget the old answer",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "With the cache, how long did the second request for product 1 take?",
        options: ["About 1 second, same as the first", "A few milliseconds", "About 10 seconds", "It failed"],
        answer: 1,
        explain: "It was a hit: answered from memory without touching the 1-second database.",
      },
      {
        id: "s2",
        prompt: "In step 5, right after changing the price to 5, which price did product 1 show?",
        options: ["5, the new price", "4, the old price", "An error", "Nothing"],
        answer: 1,
        explain: "The cache still held the old copy, and its 10 s TTL hadn't run out yet.",
      },
      {
        id: "s3",
        prompt: "After adding cache.delete(id), how long did the request right after a price change take?",
        options: [
          "A few milliseconds, with the old price",
          "About 1 second, with the new price",
          "A few milliseconds, with the new price",
          "About 10 seconds",
        ],
        answer: 1,
        explain: "Deleting the entry makes the next request a miss: one slow trip to the database, but a fresh answer.",
      },
    ],
  },
};
