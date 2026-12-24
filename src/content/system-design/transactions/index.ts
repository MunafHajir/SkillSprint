import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run on Node 26 in all three modes before shipping.
const BUY_JS = `// buy.js: two people try to buy the last seat at the same moment
// usage: node buy.js naive   |   node buy.js atomic   |   node buy.js lock
const { DatabaseSync } = require("node:sqlite");

const mode = process.argv[2] || "naive";
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// a fresh database with ONE seat left
const setup = new DatabaseSync("tickets.db");
setup.exec(\`
  DROP TABLE IF EXISTS events;
  DROP TABLE IF EXISTS tickets;
  CREATE TABLE events (id INTEGER PRIMARY KEY, name TEXT, seats_left INTEGER);
  CREATE TABLE tickets (id INTEGER PRIMARY KEY, buyer TEXT);
  INSERT INTO events VALUES (1, 'Snip meetup', 1);
\`);
setup.close();

async function buy(buyer) {
  const db = new DatabaseSync("tickets.db"); // each buyer has their own connection
  const sell = () => {
    db.prepare("INSERT INTO tickets (buyer) VALUES (?)").run(buyer);
    console.log(\`\${buyer} got a ticket!\`);
  };

  if (mode === "naive") {
    const { seats_left } = db.prepare("SELECT seats_left FROM events WHERE id = 1").get();
    console.log(\`\${buyer} sees \${seats_left} seat(s) left\`);
    await sleep(50); // checking the card...
    if (seats_left > 0) {
      db.prepare("UPDATE events SET seats_left = ? WHERE id = 1").run(seats_left - 1);
      sell();
    }
  }

  if (mode === "atomic") {
    await sleep(50); // checking the card...
    // check and change in ONE statement: only succeeds while a seat is left
    const result = db.prepare("UPDATE events SET seats_left = seats_left - 1 WHERE id = 1 AND seats_left > 0").run();
    if (result.changes === 1) sell();
    else console.log(\`\${buyer}: sorry, sold out\`);
  }

  if (mode === "lock") {
    // take the write lock first; if someone else holds it, wait and try again
    for (;;) {
      try {
        db.exec("BEGIN IMMEDIATE");
        break;
      } catch {
        console.log(\`\${buyer} waits for the lock...\`);
        await sleep(30);
      }
    }
    const { seats_left } = db.prepare("SELECT seats_left FROM events WHERE id = 1").get();
    console.log(\`\${buyer} sees \${seats_left} seat(s) left\`);
    await sleep(50); // checking the card...
    if (seats_left > 0) {
      db.prepare("UPDATE events SET seats_left = seats_left - 1 WHERE id = 1").run();
      sell();
    } else {
      console.log(\`\${buyer}: sorry, sold out\`);
    }
    db.exec("COMMIT");
  }

  db.close();
}

(async () => {
  await Promise.all([buy("Ana"), buy("Raj")]);
  const db = new DatabaseSync("tickets.db");
  const sold = db.prepare("SELECT COUNT(*) AS n FROM tickets").get().n;
  const left = db.prepare("SELECT seats_left FROM events WHERE id = 1").get().seats_left;
  console.log(\`\\nResult: \${sold} ticket(s) sold for 1 seat, seats_left = \${left}\`);
})();`;

export const transactions: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What does the A in ACID (atomic) guarantee?",
        options: ["Changes are fast", "All the changes in a transaction happen, or none of them do", "Only one user can connect at a time", "Data is copied to another server"],
        answer: 1,
        explain: "No half-done work: never a seat taken without its ticket created.",
      },
      {
        id: "k2",
        prompt: "Two requests read seats_left = 1, then both write 0. What is this problem called?",
        options: ["A deadlock", "A race condition (a lost update)", "A full table scan", "Replication lag"],
        answer: 1,
        explain: "The outcome depends on the timing of two overlapping requests, and one update is effectively lost.",
      },
      {
        id: "k3",
        prompt: "Why should transactions that hold locks be short?",
        options: [
          "Long transactions are not allowed",
          "Everyone else who needs those rows has to wait until the lock is released",
          "Locks expire after one second",
          "Short transactions use less disk",
        ],
        answer: 1,
        explain: "Holding a lock while waiting on something slow makes every other buyer wait too.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "No protection, payment takes 200 ms, and Raj taps Buy 100 ms after Ana. Predict the result.",
        options: ["Ana gets the seat, Raj is told it's sold out", "Both get a ticket for the one seat", "Neither gets a ticket", "The database rejects Raj's write"],
        answer: 1,
        explain: "Raj reads before Ana writes, so both see 1 seat and both buy it.",
      },
      {
        id: "c2",
        prompt: "With the atomic update (… WHERE seats_left > 0), how does the second buyer find out the seat is gone?",
        options: ["The database crashes", "Their UPDATE changes 0 rows", "They wait for a lock", "They read seats_left = 1"],
        answer: 1,
        explain: "The condition is checked and applied in one step, so the second update matches no row.",
      },
      {
        id: "c3",
        prompt: "With the row lock, what does Raj experience while Ana is paying?",
        options: ["He gets a ticket immediately", "He waits until Ana commits, then sees 0 seats", "He gets an error and gives up", "He sees 1 seat and buys it"],
        answer: 1,
        explain: "The lock makes him wait for the real value, which is correct but costs him time.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Make two buyers race for the last seat in a real SQLite database, watch it sell twice, then fix it two different ways. You need Node.js 24 or newer and one terminal. Takes about 15 minutes.",
    steps: [
      {
        title: "Save the race",
        body: "Make a new folder and save this as buy.js. Each run creates a fresh tickets.db with one seat left, then lets Ana and Raj try to buy it at the same moment. Read the three modes before you run anything.",
        code: BUY_JS,
      },
      {
        title: "Run it with no protection",
        body: "Read every line it prints, especially what each buyer saw and the final result.",
        code: "node buy.js naive",
      },
      {
        title: "Fix it with an atomic update",
        body: "This mode checks and changes the seat count in one SQL statement, then looks at how many rows it changed.",
        code: "node buy.js atomic",
      },
      {
        title: "Fix it with a lock",
        body: "This mode opens a transaction with BEGIN IMMEDIATE, which takes the database's write lock. Watch what the second buyer prints.",
        code: "node buy.js lock",
      },
      {
        title: "Make it worse",
        body: "Open buy.js and change the naive mode's await sleep(50) to await sleep(0). Run node buy.js naive again. Did removing the delay fix the bug? Think about what still happens between each read and write.",
        code: "node buy.js naive",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "In naive mode, what was the final result line?",
        options: [
          "1 ticket(s) sold for 1 seat, seats_left = 0",
          "2 ticket(s) sold for 1 seat, seats_left = 0",
          "0 ticket(s) sold for 1 seat, seats_left = 1",
          "An error: database is locked",
        ],
        answer: 1,
        explain: "Both buyers read 1 before either wrote, so both bought the seat. The count still ends at 0, hiding the problem.",
      },
      {
        id: "s2",
        prompt: "In atomic mode, what did the second buyer print?",
        options: ["got a ticket!", "sorry, sold out", "waits for the lock...", "sees 1 seat(s) left"],
        answer: 1,
        explain: "Their UPDATE matched no row (seats_left was already 0), so result.changes was 0.",
      },
      {
        id: "s3",
        prompt: "In lock mode, what did Raj print before he finally read the seat count?",
        options: ["Nothing, he went first", "Raj waits for the lock...", "Raj got a ticket!", "Result: 2 ticket(s)"],
        answer: 1,
        explain: "Ana's BEGIN IMMEDIATE held the write lock, so Raj's attempt failed and he retried until Ana committed. Then he saw 0.",
      },
    ],
  },
};
