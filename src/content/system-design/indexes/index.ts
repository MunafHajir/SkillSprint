import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run on Node 26 before shipping. On that laptop, 200 lookups took ~5,100 ms
// without the index and ~12 ms with it; the file grew from 13.5 MB to 21.8 MB.
const SEED_JS = `// seed.js: fill a SQLite database with 300,000 Snip users
const { DatabaseSync } = require("node:sqlite");

const db = new DatabaseSync("snip.db");
db.exec("DROP TABLE IF EXISTS users");
db.exec("CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT, name TEXT, city TEXT)");

const insert = db.prepare("INSERT INTO users (email, name, city) VALUES (?, ?, ?)");
const cities = ["Pune", "Lagos", "Lima", "Oslo", "Hanoi"];
db.exec("BEGIN");
for (let i = 1; i <= 300_000; i++) insert.run(\`user\${i}@snip.app\`, \`User \${i}\`, cities[i % 5]);
db.exec("COMMIT");

console.log("rows:", db.prepare("SELECT COUNT(*) AS n FROM users").get().n);`;

const QUERY_JS = `// query.js: how does SQLite find one user by email, and how long do 200 lookups take?
const fs = require("fs");
const { DatabaseSync } = require("node:sqlite");

const db = new DatabaseSync("snip.db");
const sql = "SELECT * FROM users WHERE email = ?";

const plan = db.prepare("EXPLAIN QUERY PLAN " + sql).all("x").map((r) => r.detail);
console.log("plan:", plan.join("; "));

const find = db.prepare(sql);
const t0 = performance.now();
for (let i = 0; i < 200; i++) find.get(\`user\${290_000 + i}@snip.app\`);
console.log(\`200 lookups: \${(performance.now() - t0).toFixed(1)} ms\`);
console.log(\`database file: \${(fs.statSync("snip.db").size / 1e6).toFixed(1)} MB\`);`;

const ADD_INDEX_JS = `// add-index.js: build an index on the email column
const { DatabaseSync } = require("node:sqlite");

const db = new DatabaseSync("snip.db");
const t0 = performance.now();
db.exec("CREATE INDEX IF NOT EXISTS idx_users_email ON users (email)");
console.log(\`index built in \${(performance.now() - t0).toFixed(0)} ms\`);`;

const PLAN_JS = `// plan.js: ask SQLite how it would run three different searches
const { DatabaseSync } = require("node:sqlite");

const db = new DatabaseSync("snip.db");
const queries = {
  "by id": "SELECT * FROM users WHERE id = 42",
  "by email": "SELECT * FROM users WHERE email = 'user42@snip.app'",
  "by city": "SELECT * FROM users WHERE city = 'Lima'",
};
for (const [name, sql] of Object.entries(queries)) {
  const plan = db.prepare("EXPLAIN QUERY PLAN " + sql).all().map((r) => r.detail);
  console.log(\`\${name.padEnd(9)} \${plan.join("; ")}\`);
}`;

export const indexes: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What does a database do for WHERE email = ? when email has no index?",
        options: ["It jumps straight to the row", "It reads every row and checks the email: a full table scan", "It refuses the query", "It asks the primary key index"],
        answer: 1,
        explain: "With nothing sorted by email, the only way is to look at every row.",
      },
      {
        id: "k2",
        prompt: "The table grows from 1 million to 100 million rows. Roughly how do the two searches change?",
        options: [
          "Both get about 100× slower",
          "The scan gets about 100× slower; the index search adds about one step",
          "Both stay the same",
          "The index gets 100× slower, the scan stays the same",
        ],
        answer: 1,
        explain: "A B-tree is wide and shallow, so 100× more rows usually means one more level.",
      },
      {
        id: "k3",
        prompt: "Why not put an index on every column?",
        options: [
          "Databases only allow one index",
          "Every write must update every index, and each index takes space",
          "Indexes make reads slower",
          "Indexes are deleted on restart",
        ],
        answer: 1,
        explain: "Indexes trade write speed and storage for read speed. Add them for the searches you actually run.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "There's an index on email. You search WHERE city = 'Lima'. What does the database do?",
        options: ["Uses the email index", "A full table scan: the email index is sorted by email, not city", "Returns nothing", "Builds a city index automatically"],
        answer: 1,
        explain: "An index only helps queries on its own columns.",
      },
      {
        id: "c2",
        prompt: "With the email index, how many places does inserting one new user write to?",
        options: ["One: the table", "Two: the table and the email index", "None until the next restart", "One per row in the table"],
        answer: 1,
        explain: "The new email must be added to the right spot in the sorted index too.",
      },
      {
        id: "c3",
        prompt: "At 10,000 rows, is the email index worth it?",
        options: [
          "It helps a little: a scan of 10k rows is already fast, the gap grows as the table grows",
          "It makes reads slower",
          "Indexes only work above a million rows",
          "It's needed or the query fails",
        ],
        answer: 0,
        explain: "Small tables scan quickly. The bigger the table, the bigger the win.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Fill a real SQLite database with 300,000 users using Node's built-in SQLite, time a search, add an index, and time it again. You need Node.js 24 or newer and one terminal. Takes about 15 minutes.",
    steps: [
      {
        title: "Fill the database",
        body: "Make a new folder, save this as seed.js and run it. It creates snip.db with 300,000 users. It takes a few seconds.",
        code: `${SEED_JS}\n\n# then:\nnode seed.js`,
      },
      {
        title: "Search without an index",
        body: "Save this as query.js and run it. It prints how SQLite plans to find a user by email, times 200 lookups, and shows the database file size. Write the numbers down.",
        code: `${QUERY_JS}\n\n# then:\nnode query.js`,
      },
      {
        title: "Add an index on email",
        body: "Save this as add-index.js and run it once.",
        code: `${ADD_INDEX_JS}\n\n# then:\nnode add-index.js`,
      },
      {
        title: "Search again",
        body: "Run query.js again and compare all three lines with your notes from step 2.",
        code: "node query.js",
      },
      {
        title: "Which searches use an index?",
        body: "Save this as plan.js and run it. It asks SQLite how it would find a user by id, by email and by city.",
        code: `${PLAN_JS}\n\n# then:\nnode plan.js`,
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "In step 2, what plan did SQLite print?",
        options: ["SEARCH users USING INDEX idx_users_email (email=?)", "SCAN users", "SEARCH users USING INTEGER PRIMARY KEY", "No plan, just an error"],
        answer: 1,
        explain: "Without an index on email, SQLite scans the whole table.",
      },
      {
        id: "s2",
        prompt: "How did the 200 lookups change after adding the index?",
        options: ["About the same", "Hundreds of times faster (seconds down to milliseconds)", "Slower", "About twice as fast"],
        answer: 1,
        explain: "On a typical laptop, around 5 seconds becomes around 10–20 ms: a full scan per lookup vs a few B-tree steps.",
      },
      {
        id: "s3",
        prompt: "What happened to the database file size, and what did plan.js say for the search by city?",
        options: [
          "It shrank; city used the email index",
          "It grew by several MB; city still said SCAN users",
          "It stayed the same; city used the primary key",
          "It grew; city used the email index",
        ],
        answer: 1,
        explain: "The index is a sorted copy of every email, so it takes space. It only helps searches on email.",
      },
    ],
  },
};
