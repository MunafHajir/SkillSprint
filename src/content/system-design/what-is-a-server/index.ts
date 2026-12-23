import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

const SERVER_JS = `// server.js
const http = require("http");

const server = http.createServer((req, res) => {
  console.log(new Date().toISOString(), req.method, req.url);
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Hello from my server!\\n");
});

server.listen(3000, () => console.log("Listening on http://localhost:3000"));`;

const SLOW_JS = `// slow.js: every request takes 3 seconds
const http = require("http");

http.createServer((req, res) => {
  console.log("got", req.url);
  setTimeout(() => res.end("done\\n"), 3000);
}).listen(3001, () => console.log("Slow server on http://localhost:3001"));`;

export const whatIsAServer: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What makes a computer a \"server\"?",
        options: [
          "It has special server-grade hardware",
          "It runs a program that waits for requests and answers them",
          "It is located in a data center",
          "It has no screen or keyboard",
        ],
        answer: 1,
        explain: "Any computer becomes a server when it runs a program that listens for and answers requests.",
      },
      {
        id: "k2",
        prompt: "What is latency?",
        options: [
          "The number of requests a server can handle at once",
          "The size of a response",
          "The time from sending a request until the response arrives",
          "How long a server has been running",
        ],
        answer: 2,
        explain: "Latency is the round-trip time a user feels: request out, processing, response back.",
      },
      {
        id: "k3",
        prompt: "A server program \"listens on port 3000\". What is the port?",
        options: [
          "The physical cable the server is plugged into",
          "A numbered door on the machine where that program receives requests",
          "The amount of memory the program uses",
          "The server's version number",
        ],
        answer: 1,
        explain: "One machine can run many server programs; the port number tells requests which program they're for.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "The server can work on 2 requests at once. 6 clients send a request at the same moment. Predict what happens.",
        options: [
          "4 requests fail immediately",
          "2 are processed, 4 wait in a queue and are answered later",
          "All 6 are processed at the same time, just slower",
          "The server picks 2 clients and ignores the rest forever",
        ],
        answer: 1,
        explain: "Extra requests wait in a queue. They aren't lost, but they take longer to be answered.",
      },
      {
        id: "c2",
        prompt: "You keep 6 clients and raise processing time from 0.9s to 2.6s. What happens to latency for a client with a simple request?",
        options: [
          "It stays the same because its request is simple",
          "It goes up, because it waits behind other requests in the queue",
          "It goes down because the server tries harder",
          "Its request fails",
        ],
        answer: 1,
        explain: "When the queue grows, everyone waits longer, even for simple requests.",
      },
      {
        id: "c3",
        prompt: "The server is switched off while 2 requests are being processed. Predict what the clients see.",
        options: [
          "The 2 requests finish, then new ones fail",
          "Their requests fail, and new requests fail too",
          "The requests wait until the server comes back",
          "Another server automatically takes over",
        ],
        answer: 1,
        explain: "With one server, work in progress is lost and nobody answers new requests: a single point of failure.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Build and run a real server on your own laptop, talk to it, slow it down, then kill it. You need Node.js and a terminal. Takes about 10 minutes.",
    steps: [
      {
        title: "Create the server",
        body: "Make an empty folder and create a file named server.js with this code. It answers every request with a line of text and logs what it received.",
        code: SERVER_JS,
      },
      {
        title: "Start it",
        body: "Run it. The program is now a server: it's waiting for requests on port 3000. Leave this terminal open.",
        code: "node server.js",
      },
      {
        title: "Send a request with curl",
        body: "In a second terminal, be the client. Watch the server terminal too: every request shows up there.",
        code: "curl http://localhost:3000",
      },
      {
        title: "Open it in a browser",
        body: "Visit http://localhost:3000 in your browser. Look carefully at what the server terminal logs for this one page visit.",
      },
      {
        title: "Send 3 requests at once",
        body: "Create slow.js and start it in its own terminal. Then fire 3 requests at the same time and time them. (On Windows, use Git Bash or WSL for this command.)",
        code: `${SLOW_JS}\n\n# then, in another terminal (macOS/Linux/Git Bash):\ntime (curl -s localhost:3001 & curl -s localhost:3001 & curl -s localhost:3001 & wait)`,
      },
      {
        title: "Kill the server",
        body: "Stop server.js with Ctrl+C, then run the curl command against port 3000 again. Note exactly what curl says.",
        code: "curl http://localhost:3000",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "When you opened http://localhost:3000 in the browser, what did the server terminal log?",
        options: [
          "Nothing, browsers don't send requests to localhost",
          "One line: GET /",
          "Two lines: GET / and GET /favicon.ico",
          "An error, because browsers need HTTPS",
        ],
        answer: 2,
        explain: "Browsers automatically ask for /favicon.ico (the tab icon), so one page visit makes two requests.",
      },
      {
        id: "s2",
        prompt: "After stopping the server, what did curl report?",
        options: [
          "A 404 Not Found page",
          "An empty response with status 200",
          "Failed to connect … Connection refused (or \"Couldn't connect to server\")",
          "It waited forever",
        ],
        answer: 2,
        explain: "No program is listening on port 3000 any more, so the operating system refuses the connection.",
      },
      {
        id: "s3",
        prompt: "With slow.js, roughly how long did the 3 parallel requests take in total?",
        options: [
          "About 3 seconds: Node handled them at the same time",
          "About 9 seconds: one after another",
          "Under 1 second",
          "They all failed",
        ],
        answer: 0,
        explain: "Node's setTimeout doesn't block, so the server works on all three at once. Real servers differ in how many they can handle at once, which is what the queue in the scene shows.",
      },
    ],
  },
};
