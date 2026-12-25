import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run on Node 26 before shipping: the poller made 7 requests (5 empty) and got messages
// 623 ms and 1945 ms late; the SSE listener held 1 connection and got them 0–1 ms after they were sent.
const CHAT_JS = `// chat.js: a tiny chat server on port 5000 that offers polling AND server-sent events
const http = require("http");

const messages = []; // { id, text, at }
const listeners = new Set(); // open server-sent-event connections
const stats = { polls: 0, emptyPolls: 0, pushed: 0 };

http
  .createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");

    if (req.method === "POST" && url.pathname === "/send") {
      const msg = { id: messages.length + 1, text: url.searchParams.get("text") || "hi", at: Date.now() };
      messages.push(msg);
      for (const client of listeners) {
        client.write(\`data: \${JSON.stringify(msg)}\\n\\n\`); // push it to everyone listening, right now
        stats.pushed++;
      }
      return res.end(\`sent #\${msg.id}\\n\`);
    }

    // polling: "anything new since message N?"
    if (url.pathname === "/messages") {
      const since = Number(url.searchParams.get("since") || 0);
      const fresh = messages.filter((m) => m.id > since);
      stats.polls++;
      if (fresh.length === 0) stats.emptyPolls++;
      res.setHeader("Content-Type", "application/json");
      return res.end(JSON.stringify(fresh));
    }

    // server-sent events: keep the connection open and push messages down it
    if (url.pathname === "/events") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache", Connection: "keep-alive" });
      res.write(": connected\\n\\n");
      listeners.add(res);
      req.on("close", () => listeners.delete(res));
      return;
    }

    if (url.pathname === "/stats") return res.end(JSON.stringify({ ...stats, listeners: listeners.size }) + "\\n");
    res.writeHead(404);
    res.end();
  })
  .listen(5000, () => console.log("Chat server on http://localhost:5000"));`;

const POLL_JS = `// poll.js: ask the server for new messages every 2 seconds
let since = 0;
let polls = 0;

setInterval(async () => {
  polls++;
  const fresh = await (await fetch(\`http://localhost:5000/messages?since=\${since}\`)).json();
  for (const m of fresh) {
    console.log(\`poll #\${polls}: "\${m.text}" (arrived \${Date.now() - m.at} ms after it was sent)\`);
    since = m.id;
  }
  if (fresh.length === 0) console.log(\`poll #\${polls}: nothing new\`);
}, 2000);`;

const LISTEN_JS = `// listen.js: open one server-sent-events connection and print messages as they are pushed
(async () => {
  const res = await fetch("http://localhost:5000/events");
  const decoder = new TextDecoder();
  for await (const chunk of res.body) {
    for (const line of decoder.decode(chunk).split("\\n")) {
      if (!line.startsWith("data: ")) continue;
      const m = JSON.parse(line.slice(6));
      console.log(\`pushed: "\${m.text}" (arrived \${Date.now() - m.at} ms after it was sent)\`);
    }
  }
})();`;

export const realtime: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What's the main cost of polling every 2 seconds?",
        options: ["Messages arrive out of order", "Up to 2 s of delay, and lots of requests that come back empty", "It doesn't work in browsers", "It needs WebSockets"],
        answer: 1,
        explain: "Most polls find nothing, and a message waits until the next poll.",
      },
      {
        id: "k2",
        prompt: "How do Server-Sent Events differ from WebSockets?",
        options: ["SSE is two-way, WebSockets one-way", "SSE pushes from server to client only; WebSockets let both sides send at any time", "SSE needs polling", "There's no difference"],
        answer: 1,
        explain: "SSE is a one-way stream over HTTP; a WebSocket is a two-way channel.",
      },
      {
        id: "k3",
        prompt: "Mo is connected to server 1 and Ana to server 7. How does Mo's message reach Ana?",
        options: ["It can't", "Servers pass it between them, often through pub/sub", "Ana polls server 1", "The load balancer copies it"],
        answer: 1,
        explain: "Push needs a way for servers to hand messages to the server holding the recipient's connection.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Polling every 2 s, a message reaches the server just after Ana's poll. Roughly how long until she sees it?",
        options: ["Instantly", "Almost 2 seconds, at the next poll", "10 seconds", "Never"],
        answer: 1,
        explain: "It waits on the server until Ana asks again.",
      },
      {
        id: "c2",
        prompt: "100,000 users each poll every 0.5 s. About how many requests per second hit the servers?",
        options: ["50,000", "200,000", "500", "100,000"],
        answer: 1,
        explain: "100,000 ÷ 0.5 s = 200,000 per second, nearly all empty.",
      },
      {
        id: "c3",
        prompt: "With SSE, how many requests does Ana's app make to receive 4 messages?",
        options: ["4", "1: it opens one connection and the server pushes", "8", "One per second"],
        answer: 1,
        explain: "The connection stays open, so each message is just pushed down it.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Run a tiny chat server that offers both polling and Server-Sent Events, connect one client of each kind, send messages, and compare how late they arrive. You need Node.js, curl and four terminals in the same folder. On Windows PowerShell, type curl.exe. Takes about 15 minutes.",
    steps: [
      {
        title: "Start the chat server",
        body: "Make a new folder, save this as chat.js and run it in terminal 1. It stores messages, answers polls on /messages, and pushes messages to anyone connected to /events.",
        code: `${CHAT_JS}\n\n# terminal 1:\nnode chat.js`,
      },
      {
        title: "Start a polling client",
        body: "Save this as poll.js and run it in terminal 2. It asks for new messages every 2 seconds.",
        code: `${POLL_JS}\n\n# terminal 2:\nnode poll.js`,
      },
      {
        title: "Start a push client",
        body: "Save this as listen.js and run it in terminal 3. It opens one Server-Sent Events connection and prints whatever the server pushes.",
        code: `${LISTEN_JS}\n\n# terminal 3:\nnode listen.js`,
      },
      {
        title: "Send a few messages",
        body: "In a fourth terminal, send two or three messages a few seconds apart. Watch terminals 2 and 3 side by side.",
        code: "# Windows PowerShell\ncurl.exe -X POST \"http://localhost:5000/send?text=hello\"\ncurl.exe -X POST \"http://localhost:5000/send?text=on%20my%20way\"\n\n# macOS / Linux: the same lines with curl instead of curl.exe",
      },
      {
        title: "Count the requests",
        body: "Ask the server for its statistics.",
        code: "curl.exe http://localhost:5000/stats",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "How late did the polling client get each message?",
        options: ["Always under 5 ms", "Anywhere from a few hundred ms up to about 2 seconds", "Exactly 2 seconds every time", "It never got them"],
        answer: 1,
        explain: "It depends on how long until the next poll after the message arrived.",
      },
      {
        id: "s2",
        prompt: "How late did the push (SSE) client get them?",
        options: ["About 2 seconds", "A millisecond or two", "Only after a refresh", "Half a second"],
        answer: 1,
        explain: "The server writes each message to the open connection the moment it arrives.",
      },
      {
        id: "s3",
        prompt: "What did /stats show?",
        options: [
          "polls and emptyPolls were both 0",
          "Many polls, most of them empty, and 1 listener",
          "No listeners",
          "pushed was larger than polls",
        ],
        answer: 1,
        explain: "Polling keeps asking even when there's nothing new; the push client just holds one connection.",
      },
    ],
  },
};
