import type { TopicContent } from "@/content/types";
import Scene from "./Scene";

// race.js was run on Node 26 before shipping: naive told 105-117 fans they got one of 10 seats
// (all 10 oversold); atomic told exactly 10 (0 oversold), every run.
const RACE_JS = `// race.js: 500 fans try to buy the same 10 seats at once (Node 24+, built-in SQLite)
//   node race.js naive    -> check, then claim (two steps)
//   node race.js atomic   -> claim only if still free (one step)
const { DatabaseSync } = require("node:sqlite");
const mode = process.argv[2] || "naive";

const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE seats (id TEXT PRIMARY KEY, status TEXT, holder TEXT)");
db.exec("CREATE TABLE sales (seat TEXT, fan INTEGER)"); // every sale we told a fan about
for (let i = 1; i <= 10; i++) db.prepare("INSERT INTO seats VALUES (?, 'free', NULL)").run("B" + i);

const pause = () => new Promise((r) => setTimeout(r, Math.random() * 20)); // network + other work

async function buy(fan) {
  const seat = "B" + (1 + (fan % 10)); // everyone wants one of 10 seats
  await pause();
  if (mode === "naive") {
    const row = db.prepare("SELECT status FROM seats WHERE id = ?").get(seat); // 1. is it free?
    if (row.status !== "free") return false;
    await pause(); // ...meanwhile other fans read "free" too
    db.prepare("UPDATE seats SET status = 'sold', holder = ? WHERE id = ?").run(fan, seat); // 2. claim it
  } else {
    const { changes } = db
      .prepare("UPDATE seats SET status = 'sold', holder = ? WHERE id = ? AND status = 'free'")
      .run(fan, seat); // check + claim in one statement
    if (changes === 0) return false;
  }
  db.prepare("INSERT INTO sales VALUES (?, ?)").run(seat, fan);
  return true;
}

(async () => {
  const results = await Promise.all(Array.from({ length: 500 }, (_, fan) => buy(fan)));
  const told = results.filter(Boolean).length;
  const oversold = db.prepare("SELECT seat, COUNT(*) AS n FROM sales GROUP BY seat HAVING n > 1").all();
  console.log(\`mode: \${mode}\`);
  console.log(\`fans told "you got a seat": \${told} (there are 10 seats)\`);
  console.log(\`seats sold more than once: \${oversold.length}\`);
})();`;

const MODEL_ANSWER = `REQUIREMENTS
  Browse events and a seat map; pick seats; hold them briefly; pay; get a ticket.
  Never sell a seat twice. Survive an on-sale spike of ~2M users. Fair order.

NUMBERS
  50,000 seats, 2M users at 10:00 -> let in ~2,000/min; checkout ~35/s; seat-map reads far higher.

DATA
  seats(event_id, seat_id, status free|held|sold, holder, hold_until, version)  PK (event_id, seat_id)
  orders(order_id, user_id, seats, status, idempotency_key)

HOLD (the critical step)
  UPDATE seats SET status='held', holder=:u, hold_until=now()+10min
   WHERE event_id=:e AND seat_id IN (:seats) AND status='free'
  -> in one transaction; if fewer rows changed than seats asked for, roll back and say "taken".

PAY
  payment call with idempotency key = order id; on success: held -> sold (only if holder = user and not expired).
  Expiry job (or check on read): held AND hold_until < now() -> free.

SPIKE
  Waiting room / virtual queue in front (token with position, admitted at a fixed rate).
  Seat map from cache/CDN, refreshed every few seconds; the DB hold is the final word.
  Inventory for one event lives on one shard, so holds stay single-shard transactions.

TRADE-OFFS
  Strong consistency for inventory, eventual for browsing.
  Held seats are briefly unavailable to others, in exchange for a fair checkout.
  Waiting is better than errors: the queue protects the database.`;

export const ticketBooking: TopicContent = {
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Why can 'check if free, then mark sold' sell a seat twice?",
        options: ["Databases lose writes", "Two buyers can both read 'free' before either writes 'sold'", "Payments fail", "The cache is stale"],
        answer: 1,
        explain: "Two separate steps leave a gap where another request can slip in.",
      },
      {
        id: "c2",
        prompt: "What does the atomic hold do differently?",
        options: ["Locks the whole table for an hour", "Claims the seat only if it's still free, in a single statement: one buyer changes 1 row, the other 0", "Asks the user twice", "Uses a bigger server"],
        answer: 1,
        explain: "A conditional update makes check-and-claim one step the database runs one at a time.",
      },
      {
        id: "c3",
        prompt: "What is the waiting room for?",
        options: ["Selling more seats", "Letting a huge spike in at a rate the system can handle, in fair order", "Caching the seat map", "Taking payments"],
        answer: 1,
        explain: "It turns a stampede into a steady flow, so the database never sees 2 million people at once.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "First watch overselling happen with a tiny script, then fix it with a one-line change. Then design the full booking system and compare with a model answer. You need Node.js 24 or newer and one terminal. Takes about 30 minutes.",
    steps: [
      {
        title: "Save the race",
        body: "Make a new folder and save this as race.js. 500 fans try to buy 10 seats at the same moment. Look at the two versions of buy(): naive checks then claims; atomic does both in one UPDATE.",
        code: RACE_JS,
      },
      {
        title: "Run the naive version",
        body: "Run it twice. How many fans were told they got a seat? How many seats were sold more than once? Do you get the same numbers both times?",
        code: "node race.js naive\nnode race.js naive",
      },
      {
        title: "Run the atomic version",
        body: "Now run the version that only claims a seat if it's still free.",
        code: "node race.js atomic\nnode race.js atomic",
      },
      { title: "Design the rest", body: "On paper: add holds that expire after 10 minutes, payment that can be retried safely, and a way to survive 2 million fans arriving at 10:00. Which data needs strong consistency, and which can be a few seconds stale?" },
      { title: "Compare with a model answer", body: "Here's one good design. Where did yours differ, and why?", code: MODEL_ANSWER },
    ],
    check: [
      {
        id: "s1",
        prompt: "With the naive version, how many fans were told they got a seat?",
        options: ["Exactly 10", "About 100 or more, varying run to run", "0", "All 500"],
        answer: 1,
        explain: "Many fans read 'free' during the gap, and all of them claimed the seat. The exact number changes with timing.",
      },
      {
        id: "s2",
        prompt: "With the atomic version, how many seats were sold more than once?",
        options: ["0", "1", "5", "10"],
        answer: 0,
        explain: "Exactly 10 fans got seats; everyone else's UPDATE changed 0 rows.",
      },
      {
        id: "s3",
        prompt: "In the model answer, which data must be strongly consistent?",
        options: ["The seat map shown to browsers", "Seat inventory: holds and sales", "Event descriptions", "The waiting-room position"],
        answer: 1,
        explain: "Inventory decides who gets a seat; browsing can be cached and a little stale.",
      },
    ],
  },
};
