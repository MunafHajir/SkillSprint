import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run on Node 26 before shipping: 1 worker took 10.1 s for 30 jobs, 3 workers 3.8 s
// (10 jobs each, 0 done twice); a killed worker's job came back after 5 s and was finished as attempt 2.
const ENQUEUE_JS = `// enqueue.js: put 30 "resize photo" jobs on the queue (a table in SQLite)
const { DatabaseSync } = require("node:sqlite");

const db = new DatabaseSync("queue.db");
db.exec("PRAGMA journal_mode = WAL");
db.exec(\`CREATE TABLE IF NOT EXISTS jobs (
  id INTEGER PRIMARY KEY, task TEXT, status TEXT DEFAULT 'queued',
  worker TEXT, claimed_at INTEGER, attempts INTEGER DEFAULT 0)\`);

const add = db.prepare("INSERT INTO jobs (task) VALUES (?)");
for (let i = 1; i <= 30; i++) add.run(\`resize photo \${i}\`);
console.log("queued 30 jobs; the app can answer the user right away");`;

const WORKER_JS = `// worker.js: take jobs off the queue one at a time and do them
// usage: node worker.js A     (give each worker a name)
const { DatabaseSync } = require("node:sqlite");

const name = process.argv[2] || "A";
const db = new DatabaseSync("queue.db");
db.exec("PRAGMA busy_timeout = 3000"); // wait politely if another worker is writing
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const VISIBILITY_MS = 5000; // a job claimed longer ago than this is assumed abandoned

// claim the oldest available job in ONE statement, so two workers can never grab the same one
const claim = db.prepare(\`
  UPDATE jobs SET status = 'working', worker = ?, claimed_at = ?, attempts = attempts + 1
  WHERE id = (
    SELECT id FROM jobs
    WHERE status = 'queued' OR (status = 'working' AND claimed_at < ?)
    ORDER BY id LIMIT 1)
  RETURNING id, task, attempts\`);
const finish = db.prepare("UPDATE jobs SET status = 'done' WHERE id = ?");

(async () => {
  const started = Date.now();
  let count = 0;
  for (;;) {
    const job = claim.get(name, Date.now(), Date.now() - VISIBILITY_MS);
    if (!job) break; // queue is empty
    console.log(\`\${name}: \${job.task}\${job.attempts > 1 ? \` (attempt \${job.attempts}, its last worker vanished)\` : ""}\`);
    await sleep(300); // pretend to resize the photo
    finish.run(job.id); // acknowledge: only now is the job really done
    count++;
  }
  console.log(\`\${name}: queue empty, did \${count} jobs in \${((Date.now() - started) / 1000).toFixed(1)} s\`);
})();`;

const STATUS_JS = `// status.js: how many jobs are in each state, and who did them?
const { DatabaseSync } = require("node:sqlite");

const db = new DatabaseSync("queue.db");
console.table(db.prepare("SELECT status, COUNT(*) AS jobs FROM jobs GROUP BY status").all());
console.table(db.prepare("SELECT worker, COUNT(*) AS jobs FROM jobs WHERE status = 'done' GROUP BY worker").all());`;

const RESET = `# start fresh (Windows PowerShell)
Remove-Item queue.db*
# start fresh (macOS / Linux)
rm -f queue.db*`;

export const messageQueues: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Why put photo resizing on a queue instead of doing it in the upload request?",
        options: ["Queues resize faster", "The app can answer immediately, and workers do the slow part at their own pace", "It uses less storage", "Browsers require it"],
        answer: 1,
        explain: "Slow work leaves the request path, and bursts pile up safely in the queue.",
      },
      {
        id: "k2",
        prompt: "A worker crashes before acknowledging a message. What happens to the message?",
        options: ["It's lost", "After a visibility timeout it becomes available again for another worker", "It's sent back to the user", "The queue deletes all messages"],
        answer: 1,
        explain: "That's why delivery is at-least-once and jobs should be safe to repeat.",
      },
      {
        id: "k3",
        prompt: "What is a dead-letter queue for?",
        options: ["Messages for users who left", "Messages that keep failing, set aside after a few attempts", "Old messages to delete", "The fastest messages"],
        answer: 1,
        explain: "A poison message shouldn't be retried forever; it goes somewhere a person can inspect it.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "During the burst with work done inline, what happens to users?",
        options: ["Nothing changes", "Waits grow and some users give up", "Uploads get faster", "The burst is ignored"],
        answer: 1,
        explain: "Arrivals outpace the app server, so the line of waiting users keeps growing.",
      },
      {
        id: "c2",
        prompt: "With a queue and one worker during the burst, what grows instead of user waits?",
        options: ["Nothing", "Queue lag: messages wait longer before a worker takes them", "Errors", "The number of servers"],
        answer: 1,
        explain: "Users are answered at once; the delay moves into the queue, where it's harmless if short.",
      },
      {
        id: "c3",
        prompt: "Worker 1 crashes holding photo 12. Predict what happens to photo 12.",
        options: ["It's lost forever", "It reappears on the queue after the visibility timeout and another worker finishes it", "Worker 2 finishes it instantly", "The user must re-upload"],
        answer: 1,
        explain: "No acknowledgement means the queue assumes the job wasn't done and hands it out again.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Build a real job queue on Node's built-in SQLite, drain it with one worker and then three, and kill a worker mid-job to watch the queue recover. You need Node.js 24 or newer and three terminals in the same folder. Takes about 20 minutes.",
    steps: [
      {
        title: "Fill the queue",
        body: "Make a new folder, save this as enqueue.js and run it. It creates queue.db with a jobs table holding 30 'resize photo' jobs.",
        code: `${ENQUEUE_JS}\n\n# then:\nnode enqueue.js`,
      },
      {
        title: "Save the worker",
        body: "Save this as worker.js. It claims the oldest available job with one atomic UPDATE (so two workers can never take the same job), works for 300 ms, then marks it done. A job claimed more than 5 seconds ago counts as abandoned and can be taken again.",
        code: WORKER_JS,
      },
      {
        title: "Drain it with one worker",
        body: "Run one worker and note how long it takes.",
        code: "node worker.js A",
      },
      {
        title: "Now three workers",
        body: "Start fresh and fill the queue again. Then start three workers at about the same time, one per terminal, and compare their final lines.",
        code: `${RESET}\nnode enqueue.js\n\n# terminal 1, 2 and 3:\nnode worker.js A\nnode worker.js B\nnode worker.js C`,
      },
      {
        title: "Kill a worker mid-job",
        body: "Start fresh and fill the queue again. Start worker A and stop it with Ctrl+C after a second. Then start worker B and watch its output for the job A was holding.",
        code: `${RESET}\nnode enqueue.js\nnode worker.js A    # press Ctrl+C after about a second\nnode worker.js B`,
      },
      {
        title: "Check the result",
        body: "Save this as status.js and run it to see how many jobs are done and which worker did them.",
        code: `${STATUS_JS}\n\n# then:\nnode status.js`,
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "How did three workers compare with one?",
        options: ["About the same time", "About three times faster, each doing about a third of the jobs", "Slower, because they fought over jobs", "Only worker A did anything"],
        answer: 1,
        explain: "On a typical laptop, about 10 s with one worker and under 4 s with three, about 10 jobs each.",
      },
      {
        id: "s2",
        prompt: "After you killed worker A, what did worker B print for the job A was holding?",
        options: ["Nothing; that job was lost", "… (attempt 2, its last worker vanished)", "An error", "That the queue was empty"],
        answer: 1,
        explain: "A never marked it done, so once it had been claimed for 5 seconds it became available again.",
      },
      {
        id: "s3",
        prompt: "What did status.js show at the end of the crash test?",
        options: ["29 done, 1 lost", "30 done, split between A and B", "Only B's jobs", "Jobs stuck as 'working'"],
        answer: 1,
        explain: "Every job got done exactly once from the queue's point of view, even though one ran twice in total.",
      },
    ],
  },
};
