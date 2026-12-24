import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

const SERVERS_JS = `// servers.js: three small servers on ports 3001, 3002 and 3003
const http = require("http");

for (const port of [8081, 8082, 8083]) {
  const server = http.createServer((req, res) => {
    if (req.url === "/stop") {
      res.end(\`Server \${port} stopping\\n\`);
      server.close();
      server.closeAllConnections();
      console.log(\`Server \${port} stopped\`);
      return;
    }
    setTimeout(() => res.end(\`Hello from server \${port}\\n\`), 100); // 0.1 s of "work"
  });
  server.listen(port, () => console.log(\`Server listening on http://localhost:\${port}\`));
}`;

const LB_JS = `// lb.js: a round-robin load balancer on port 8080
const http = require("http");

const servers = [8081, 8082, 8083];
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

const LB2_JS = `// lb.js, version 2: skips servers that don't answer
const http = require("http");

const servers = [8081, 8082, 8083];
const downUntil = {}; // port -> time we'll try it again
let next = 0;

function pick() {
  for (let i = 0; i < servers.length; i++) {
    const port = servers[next];
    next = (next + 1) % servers.length;
    if (!(downUntil[port] > Date.now())) return port;
  }
  return null; // every server is down
}

function forward(req, res, tries) {
  const port = pick();
  if (port === null || tries === 0) {
    res.writeHead(503);
    res.end("No healthy servers\\n");
    return;
  }
  const upstream = http.request({ port, path: req.url, method: req.method, headers: req.headers }, (up) => {
    console.log(\`\${req.method} \${req.url} -> \${port}\`);
    res.writeHead(up.statusCode, up.headers);
    up.pipe(res);
  });
  upstream.on("error", () => {
    console.log(\`Server \${port} failed, skipping it for 10 s\`);
    downUntil[port] = Date.now() + 10_000;
    forward(req, res, tries - 1); // try the next one
  });
  upstream.end();
}

http.createServer((req, res) => forward(req, res, servers.length)).listen(8080, () => console.log("Load balancer on http://localhost:8080"));`;

export const loadBalancing: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What does a load balancer do?",
        options: [
          "Makes each server faster",
          "Gives users one address and forwards each request to one of several servers",
          "Stores copies of pages close to users",
          "Splits one request into pieces for different servers",
        ],
        answer: 1,
        explain: "It's the front door: one address for users, many servers behind it.",
      },
      {
        id: "k2",
        prompt: "One of your servers is much slower than the others. Which strategy copes best?",
        options: ["Round robin", "Least connections", "Random", "They're all the same"],
        answer: 1,
        explain: "Least connections sees the slow server is still busy and sends new requests elsewhere.",
      },
      {
        id: "k3",
        prompt: "What happens to a server that fails its health checks?",
        options: [
          "It gets restarted by the load balancer",
          "It's taken out of rotation until it answers again",
          "Its requests are queued until it comes back",
          "Users are told to try another address",
        ],
        answer: 1,
        explain: "The balancer stops sending it traffic. Restarting it is someone else's job (you, or your platform).",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Round robin, three servers, server 3 is 3× slower. What happens as traffic rises?",
        options: [
          "All three queues grow equally",
          "Server 3's queue grows while servers 1 and 2 still have free slots",
          "Server 3 gets fewer requests automatically",
          "Nothing, round robin handles it",
        ],
        answer: 1,
        explain: "Round robin gives every server the same share, whatever its speed.",
      },
      {
        id: "c2",
        prompt: "Server 2 is dead and health checks are off. Roughly what share of requests fail with round robin?",
        options: ["None", "About a third", "About half", "All of them"],
        answer: 1,
        explain: "Every third request is still sent to the dead server.",
      },
      {
        id: "c3",
        prompt: "With health checks on, server 2 dead and 8 req/s arriving, the two remaining servers (4 req/s each) are at...",
        options: ["50% of capacity", "100% of capacity, so latency rises", "200% of capacity", "0%, the balancer queues requests itself"],
        answer: 1,
        explain: "Health checks stop the errors, but you've lost a third of your capacity. Leave headroom for failures.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Build a tiny load balancer in Node.js, watch it take turns, then break a server and make the balancer route around it. You need Node.js, curl and two terminals. On Windows PowerShell, type curl.exe. Takes about 20 minutes.",
    steps: [
      {
        title: "Start three servers",
        body: "Make a new folder, save this as servers.js and run it. It starts three small servers on ports 8081 to 8083, each answering with its own port. Leave it running.",
        code: `${SERVERS_JS}\n\n# then:\nnode servers.js`,
      },
      {
        title: "Add a round-robin load balancer",
        body: "In a second terminal, in the same folder, save this as lb.js and run it. It listens on port 8080 and forwards each request to the next server in turn. It prints which server it chose.",
        code: `${LB_JS}\n\n# then:\nnode lb.js`,
      },
      {
        title: "Send six requests",
        body: "In a third terminal, ask the balancer six times. Read which server answered each one, and watch the balancer's log.",
        code: "# Windows PowerShell\n1..6 | ForEach-Object { curl.exe -s http://localhost:8080 }\n\n# macOS / Linux\nfor i in 1 2 3 4 5 6; do curl -s http://localhost:8080; done",
      },
      {
        title: "Stop one server",
        body: "Ask server 8082 to shut down (servers.js has a /stop door for this), then send six requests through the balancer again.",
        code: "curl.exe -s http://localhost:8082/stop\n1..6 | ForEach-Object { curl.exe -s http://localhost:8080 }\n\n# macOS / Linux: use curl instead of curl.exe and the for loop from the step above",
      },
      {
        title: "Teach the balancer to skip dead servers",
        body: "Stop lb.js (Ctrl+C) and replace it with this version. When a server doesn't answer, it skips that server for 10 seconds and tries the next one. Start it and send six requests again. Keep servers.js running as it is, with 8082 still stopped.",
        code: `${LB2_JS}\n\n# then:\nnode lb.js`,
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "In step 3, which servers answered your six requests?",
        options: ["8081 six times", "8081, 8082, 8083, 8081, 8082, 8083", "A random mix", "Only 8080"],
        answer: 1,
        explain: "Round robin: each server in turn, then around again.",
      },
      {
        id: "s2",
        prompt: "After you stopped 8082, what did every third request show with the first lb.js?",
        options: ["Hello from server 8083", "Server 8082 is not answering", "Nothing, curl hung forever", "No healthy servers"],
        answer: 1,
        explain: "The first balancer has no health checks, so it keeps picking the dead server on its turn.",
      },
      {
        id: "s3",
        prompt: "With the new lb.js, what did the balancer print the first time it tried 8082?",
        options: [
          "GET / -> 8082",
          "Server 8082 failed, skipping it for 10 s",
          "No healthy servers",
          "It never tried 8082",
        ],
        answer: 1,
        explain: "It found out on a real request, retried the next server, and skipped 8082 after that. Real balancers also check in the background.",
      },
    ],
  },
};
