import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run end to end on Node 26 before shipping (memory mode, store mode, restart).
const SERVERS_JS = `// servers.js: two copies of Snip on ports 8081 and 8082
const http = require("http");
const crypto = require("crypto");

const USE_STORE = process.env.STORE === "1";
const STORE = "http://localhost:7000/sessions/";

for (const port of [8081, 8082]) {
  const sessions = new Map(); // this server's own memory

  http
    .createServer(async (req, res) => {
      const url = new URL(req.url, "http://localhost");
      const sid = (req.headers.cookie || "").match(/sid=(\\w+)/)?.[1];

      if (url.pathname === "/login") {
        const user = url.searchParams.get("user") || "mo";
        const id = crypto.randomBytes(4).toString("hex");
        if (USE_STORE) await fetch(STORE + id, { method: "PUT", body: user });
        else sessions.set(id, user);
        res.writeHead(200, { "Set-Cookie": \`sid=\${id}\` });
        return res.end(\`Server \${port}: logged in as \${user}\\n\`);
      }

      if (url.pathname === "/me") {
        let user = null;
        if (sid && USE_STORE) {
          const r = await fetch(STORE + sid);
          if (r.ok) user = await r.text();
        } else if (sid) {
          user = sessions.get(sid) ?? null;
        }
        if (!user) {
          res.writeHead(401);
          return res.end(\`Server \${port}: who are you? Please log in\\n\`);
        }
        return res.end(\`Server \${port}: hi \${user}!\\n\`);
      }

      res.writeHead(404);
      res.end("Try /login or /me\\n");
    })
    .listen(port, () => console.log(\`Snip on http://localhost:\${port}, sessions in \${USE_STORE ? "the store" : "memory"}\`));
}`;

const LB_JS = `// lb.js: a round-robin load balancer on port 8080
const http = require("http");

const servers = [8081, 8082];
let next = 0;

http
  .createServer((req, res) => {
    const port = servers[next];
    next = (next + 1) % servers.length; // take turns
    console.log(\`\${req.method} \${req.url} -> \${port}\`);

    const upstream = http.request({ port, path: req.url, method: req.method, headers: req.headers }, (up) => {
      res.writeHead(up.statusCode, up.headers);
      up.pipe(res);
    });
    upstream.on("error", () => {
      res.writeHead(502);
      res.end(\`Server \${port} is not answering\\n\`);
    });
    req.pipe(upstream);
  })
  .listen(8080, () => console.log("Load balancer on http://localhost:8080"));`;

const STORE_JS = `// store.js: a tiny shared session store on port 7000 (a stand-in for Redis)
const http = require("http");

const sessions = new Map();

http
  .createServer((req, res) => {
    const id = req.url.split("/")[2];
    if (req.method === "PUT") {
      let body = "";
      req.on("data", (chunk) => (body += chunk));
      req.on("end", () => {
        sessions.set(id, body);
        console.log(\`saved \${id} = \${body}\`);
        res.end("ok");
      });
    } else if (sessions.has(id)) {
      console.log(\`looked up \${id}\`);
      res.end(sessions.get(id));
    } else {
      console.log(\`looked up \${id}: not found\`);
      res.writeHead(404);
      res.end();
    }
  })
  .listen(7000, () => console.log("Session store on http://localhost:7000"));`;

const CURL_WIN = `curl.exe -s -c jar.txt -b jar.txt "http://localhost:8080/login?user=mo"
1..4 | ForEach-Object { curl.exe -s -c jar.txt -b jar.txt http://localhost:8080/me }`;

const CURL_NIX = `curl -s -c jar.txt -b jar.txt "http://localhost:8080/login?user=mo"
for i in 1 2 3 4; do curl -s -c jar.txt -b jar.txt http://localhost:8080/me; done`;

export const statelessSessions: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Why does a web app need sessions at all?",
        options: [
          "To make pages load faster",
          "Each HTTP request stands alone, so the server needs a way to know who sent it",
          "Browsers refuse to send cookies otherwise",
          "To spread traffic across servers",
        ],
        answer: 1,
        explain: "HTTP doesn't link requests together. The session (and the cookie that points to it) does.",
      },
      {
        id: "k2",
        prompt: "What makes a server \"stateless\"?",
        options: [
          "It has no database",
          "It keeps nothing between requests that another server would need",
          "It never sets cookies",
          "It restarts after every request",
        ],
        answer: 1,
        explain: "A stateless server can still use a database. It just doesn't hold anything that only it knows.",
      },
      {
        id: "k3",
        prompt: "What's the main downside of signed tokens compared with a shared session store?",
        options: [
          "Every request needs an extra lookup",
          "They're hard to cancel before they expire",
          "They only work with one server",
          "Browsers can't store them",
        ],
        answer: 1,
        explain: "Any server accepts a valid signature, so a stolen or revoked token keeps working until it expires, unless you add a store.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Three servers take turns, and sessions live in each server's memory. Mo logs in on server 1. Predict Mo's next two requests.",
        options: [
          "Both work: the load balancer knows Mo",
          "Both land on servers that don't know session 42, so Mo looks logged out",
          "The first works, the second fails",
          "Both are sent to server 1 automatically",
        ],
        answer: 1,
        explain: "Round robin sends them to servers 2 and 3, which have no note for session 42.",
      },
      {
        id: "c2",
        prompt: "Sticky sessions are on and Mo's server crashes. What happens next?",
        options: [
          "Nothing: the session is copied to another server",
          "Mo's session is lost, so the next request lands elsewhere and Mo must log in again",
          "The load balancer waits until the server comes back",
          "Mo's browser keeps the session, so it still works",
        ],
        answer: 1,
        explain: "The session lived only in that server's memory. The browser only has the number 42.",
      },
      {
        id: "c3",
        prompt: "Sessions live in a shared store. You add a fourth server. What do logged-in users notice?",
        options: ["They're all logged out", "Nothing: the new server can look their sessions up too", "Only new users can log in", "Requests get twice as slow"],
        answer: 1,
        explain: "The servers are interchangeable now, which is exactly what makes scaling out painless.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Run two copies of a tiny Snip server behind a load balancer, watch a login 'disappear', then fix it with a shared session store. You need Node.js, curl and four terminals, all in the same folder. On Windows PowerShell, type curl.exe. Takes about 20 minutes.",
    steps: [
      {
        title: "Create the Snip servers",
        body: "Make a new folder and save this as servers.js. It starts two copies of Snip (ports 8081 and 8082). Each keeps its sessions in its own memory, unless you start it with STORE=1. Run it in terminal 1 and leave it running.",
        code: `${SERVERS_JS}\n\n# terminal 1:\nnode servers.js`,
      },
      {
        title: "Put a load balancer in front",
        body: "Save this as lb.js and run it in terminal 2. It takes turns between the two servers and prints where each request went.",
        code: `${LB_JS}\n\n# terminal 2:\nnode lb.js`,
      },
      {
        title: "Log in, then ask \"who am I?\" four times",
        body: "In terminal 3, log in through the balancer, then call /me four times. The -c and -b flags save and send cookies in jar.txt, just like a browser does. Read each answer carefully.",
        code: `# Windows PowerShell\n${CURL_WIN}\n\n# macOS / Linux\n${CURL_NIX}`,
      },
      {
        title: "Start a shared session store",
        body: "Save this as store.js and run it in terminal 4. It's a tiny key-value service standing in for Redis.",
        code: `${STORE_JS}\n\n# terminal 4:\nnode store.js`,
      },
      {
        title: "Restart the servers using the store",
        body: "In terminal 1, stop servers.js (Ctrl+C) and start it again with STORE=1. Then repeat step 3 in terminal 3, and watch terminal 4 while you do.",
        code: `# Windows PowerShell (terminal 1)\n$env:STORE = "1"\nnode servers.js\n\n# macOS / Linux (terminal 1)\nSTORE=1 node servers.js`,
      },
      {
        title: "Restart the servers again",
        body: "Stop servers.js once more and start it again with STORE=1, as in step 5. Don't log in again: just call /me once with your saved cookie.",
        code: "# Windows PowerShell\ncurl.exe -s -c jar.txt -b jar.txt http://localhost:8080/me\n\n# macOS / Linux\ncurl -s -c jar.txt -b jar.txt http://localhost:8080/me",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "In step 3 (sessions in memory), what did your four /me calls show?",
        options: [
          "Four times \"hi mo!\"",
          "They alternated between \"who are you? Please log in\" and \"hi mo!\"",
          "Four times \"who are you?\"",
          "An error from the load balancer",
        ],
        answer: 1,
        explain: "Only the server you logged in on has the session. The balancer keeps alternating, so every other call lands on the server that doesn't know you.",
      },
      {
        id: "s2",
        prompt: "In step 5, what did the store terminal print each time you called /me?",
        options: ["saved <id> = mo", "looked up <id>", "Nothing", "looked up <id>: not found"],
        answer: 1,
        explain: "Whichever server got the request asked the store. One extra lookup per request is the price of stateless servers.",
      },
      {
        id: "s3",
        prompt: "In step 6, after restarting the servers, what did /me answer?",
        options: [
          "who are you? Please log in",
          "hi mo!",
          "Server 8081 is not answering",
          "Try /login or /me",
        ],
        answer: 1,
        explain: "The servers lost their memory, but the session lives in the store, so you stay logged in.",
      },
    ],
  },
};
