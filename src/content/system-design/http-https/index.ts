import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

const SERVER_JS = `// server.js (same as in "What is a server?")
const http = require("http");

const server = http.createServer((req, res) => {
  console.log(new Date().toISOString(), req.method, req.url);
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Hello from my server!\\n");
});

server.listen(3000, () => console.log("Listening on http://localhost:3000"));`;

const SERVER_404_JS = `// server.js: now only "/" exists
const http = require("http");

const server = http.createServer((req, res) => {
  console.log(new Date().toISOString(), req.method, req.url);
  if (req.url !== "/") {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not found\\n");
    return;
  }
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("Hello from my server!\\n");
});

server.listen(3000, () => console.log("Listening on http://localhost:3000"));`;

export const httpHttps: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "A client asks for /orders/42 but sends no login cookie. Which status code fits best?",
        options: ["200 OK", "301 Moved Permanently", "401 Unauthorized", "500 Internal Server Error"],
        answer: 2,
        explain: "4xx means the client's request has a problem. 401 says it needs to authenticate first.",
      },
      {
        id: "k2",
        prompt: "On public Wi-Fi you visit an https site. What can someone else on the network see?",
        options: [
          "Everything, including your password",
          "Which site you connect to, but not the pages, headers or data",
          "Nothing at all, not even that you're online",
          "Your password but not the page contents",
        ],
        answer: 1,
        explain: "TLS encrypts paths, headers and bodies. The site's name and IP are still visible to the network.",
      },
      {
        id: "k3",
        prompt: "What does the server's certificate prove?",
        options: [
          "That the server is fast",
          "That the site has no bugs",
          "That the server really owns the name you typed, vouched for by a trusted authority",
          "That the connection uses HTTP/2",
        ],
        answer: 2,
        explain: "Encryption alone could be with an impostor. The certificate ties the encryption key to the domain name.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Plain http, and the snooper changes to=bob into to=eve. Predict what the server does.",
        options: [
          "Rejects the request as tampered",
          "Sends the money to eve. It has no way to tell the request was changed",
          "Asks the browser to confirm",
          "Sends the money to bob anyway",
        ],
        answer: 1,
        explain: "Plain HTTP has no integrity check. A changed request looks exactly like a real one.",
      },
      {
        id: "c2",
        prompt: "Same attack, but with https. Predict the result.",
        options: [
          "The money goes to eve",
          "The server's integrity check fails, so the request is rejected",
          "The snooper reads the request and resends it",
          "The request goes through, just slower",
        ],
        answer: 1,
        explain: "TLS detects any changed byte, so tampering turns into a failed request instead of a silent attack.",
      },
      {
        id: "c3",
        prompt: "The server's certificate has expired. Predict what the browser does.",
        options: [
          "Sends the request anyway, encrypted",
          "Sends the request unencrypted instead",
          "Stops before sending the request and shows a \"not secure\" warning",
          "Asks the server for a new certificate and continues",
        ],
        answer: 2,
        explain: "Without a valid certificate the browser can't be sure who it's talking to, so nothing is sent.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Read real HTTP messages, give your own server a proper 404, and see HTTPS protect you. You need Node.js, curl and a terminal (on Windows PowerShell, type curl.exe). Takes about 15 minutes.",
    steps: [
      {
        title: "Start your server",
        body: "Use the server from \"What is a server?\" (or create it now) and start it.",
        code: `${SERVER_JS}\n\n# then:\nnode server.js`,
      },
      {
        title: "Read a whole response",
        body: "In a second terminal, ask for / with -i, which prints the status line and headers before the body. Then ask for a page that doesn't exist. Compare the two status lines.",
        code: "curl -i http://localhost:3000/\ncurl -i http://localhost:3000/missing",
      },
      {
        title: "Give your server a real 404",
        body: "Stop the server (Ctrl+C), replace server.js with this version, start it again and repeat both curl commands.",
        code: `${SERVER_404_JS}\n\n# then:\nnode server.js\ncurl -i http://localhost:3000/missing`,
      },
      {
        title: "See a redirect to HTTPS",
        body: "Ask a big site for its plain-http address. -I asks only for the headers. Read the status line and the Location header.",
        code: "curl -I http://github.com",
      },
      {
        title: "Meet a bad certificate",
        body: "badssl.com runs test sites with deliberately broken certificates. Ask for one whose certificate has expired and read exactly what curl says.",
        code: "curl https://expired.badssl.com",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "Before your change, what status did curl -i http://localhost:3000/missing show?",
        options: [
          "HTTP/1.1 404 Not Found",
          "HTTP/1.1 200 OK, with \"Hello from my server!\"",
          "HTTP/1.1 500 Internal Server Error",
          "curl couldn't connect",
        ],
        answer: 1,
        explain: "The server answers every path the same way. Status codes are only as honest as the code that sets them.",
      },
      {
        id: "s2",
        prompt: "What did curl -I http://github.com return?",
        options: [
          "200 OK and the GitHub homepage",
          "301 Moved Permanently, with Location: https://github.com/",
          "404 Not Found",
          "A certificate error",
        ],
        answer: 1,
        explain: "Sites redirect plain http to https so that every real conversation happens encrypted.",
      },
      {
        id: "s3",
        prompt: "What happened with https://expired.badssl.com?",
        options: [
          "The page loaded normally",
          "curl refused to continue: the certificate has expired (an SSL / certificate error)",
          "It redirected to http",
          "It returned 404 Not Found",
        ],
        answer: 1,
        explain: "Like a browser, curl won't talk to a server whose certificate it can't trust. On Windows the message mentions SEC_E_CERT_EXPIRED; on macOS/Linux it says \"certificate has expired\".",
      },
    ],
  },
};
