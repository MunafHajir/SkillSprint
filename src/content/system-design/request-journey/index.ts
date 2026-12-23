import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

const TIMING = `dns %{time_namelookup}  connect %{time_connect}  tls %{time_appconnect}  ttfb %{time_starttransfer}  total %{time_total}\\n`;

export const requestJourney: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "In what order do these happen for a brand-new https request?",
        options: [
          "TCP connect → DNS lookup → HTTP request → TLS handshake",
          "DNS lookup → TCP connect → TLS handshake → HTTP request",
          "TLS handshake → DNS lookup → TCP connect → HTTP request",
          "HTTP request → DNS lookup → TCP connect → TLS handshake",
        ],
        answer: 1,
        explain: "You need the IP (DNS) to connect (TCP), a connection to secure (TLS), and a secure connection to send the request.",
      },
      {
        id: "k2",
        prompt: "A server answers in 5 ms but is 200 ms away (round trip). Why does a new https request to it still feel slow?",
        options: [
          "Because fast servers are rate limited",
          "Because each of the ~3 round trips (TCP, TLS, request) costs 200 ms",
          "Because DNS always takes at least a second",
          "It doesn't. A 5 ms server always feels instant",
        ],
        answer: 1,
        explain: "About 3 × 200 ms = 600 ms is spent travelling before processing time even counts. Distance dominates.",
      },
      {
        id: "k3",
        prompt: "What does reusing an open connection (keep-alive) skip for the next request?",
        options: [
          "Only the DNS lookup",
          "The server's processing",
          "DNS, the TCP handshake and the TLS handshake",
          "Nothing, it only saves memory",
        ],
        answer: 2,
        explain: "The connection already exists and is already encrypted, so only the request round trip and processing remain.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "A new https request: processing 60 ms. You move the server so the round trip goes from 50 ms to 250 ms. Predict the change in total time.",
        options: [
          "About +200 ms (one round trip longer)",
          "About +600 ms (three round trips, each 200 ms longer)",
          "No change, the server is just as fast",
          "About +60 ms",
        ],
        answer: 1,
        explain: "TCP, TLS and the request are each a round trip, so the extra 200 ms is paid three times.",
      },
      {
        id: "c2",
        prompt: "You switch HTTPS off for a new connection. Predict what changes.",
        options: [
          "Nothing changes in timing",
          "One round trip fewer (no TLS handshake), but traffic is no longer encrypted",
          "DNS is skipped too",
          "The request becomes twice as fast because there's no encryption work",
        ],
        answer: 1,
        explain: "Plain http skips the TLS round trip. Encryption itself is cheap; the round trip is what costs time.",
      },
      {
        id: "c3",
        prompt: "With \"Reuse an open connection\" on, how many round trips does the request need?",
        options: ["One: just the request and response", "Two", "Three", "Four"],
        answer: 0,
        explain: "DNS, TCP and TLS were done earlier on this connection. Only GET → 200 OK remains.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Watch a real request with curl and time each phase yourself. You need a terminal and an internet connection; curl comes with macOS, Linux and Windows 10+. Takes about 10 minutes.",
    steps: [
      {
        title: "See the conversation",
        body: "Run curl in verbose mode. The page body is thrown away so you only see the conversation. On Windows PowerShell type curl.exe (plain curl is a different command there) and use NUL instead of /dev/null. Look at the first character of each line: *, > and <.",
        code: "curl -v https://example.com -o /dev/null\n\n# Windows PowerShell:\ncurl.exe -v https://example.com -o NUL",
      },
      {
        title: "Read the request and the response",
        body: "Find the line \"GET / HTTP/1.1\" and the \"Host:\" line under it. Then find the first line that starts with \"< HTTP\": that's the status line of the response. Notice which lines come from you and which from the server.",
      },
      {
        title: "Time each phase",
        body: "Ask curl to print its timings. Each number is in seconds. Compare the numbers from left to right.",
        code: `curl -o /dev/null -s -w "${TIMING}" https://example.com\n\n# Windows PowerShell:\ncurl.exe -o NUL -s -w "${TIMING}" https://example.com`,
      },
      {
        title: "Reuse the connection",
        body: "Give curl the same URL twice in one command. It keeps the connection open for the second request. You'll get two timing lines: compare them.",
        code: `curl -o /dev/null -o /dev/null -s -w "${TIMING}" https://example.com https://example.com\n\n# Windows PowerShell:\ncurl.exe -o NUL -o NUL -s -w "${TIMING}" https://example.com https://example.com`,
      },
      {
        title: "Optional: try a faraway server",
        body: "Run the timing command against a website hosted on another continent and compare connect and tls with example.com (which is served from a nearby CDN).",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "In the curl -v output, what were the lines starting with > ?",
        options: [
          "Errors from the server",
          "The request curl sent: GET / HTTP/1.1, Host, User-Agent…",
          "The HTML of the page",
          "The response headers from the server",
        ],
        answer: 1,
        explain: "> lines go out (your request), < lines come in (the response), and * lines are curl's own notes about connecting.",
      },
      {
        id: "s2",
        prompt: "In the timing line, how did the numbers dns, connect, tls, ttfb and total relate?",
        options: [
          "They were random, with no pattern",
          "Each was bigger than the one before, because each is measured from the very start",
          "They were all about equal",
          "tls was always 0",
        ],
        answer: 1,
        explain: "curl's timings are cumulative. The TLS handshake alone is tls − connect; waiting for the server is ttfb − tls.",
      },
      {
        id: "s3",
        prompt: "In the reuse step, what did the second timing line show?",
        options: [
          "The same numbers as the first line",
          "connect and tls were 0 and total was much smaller",
          "Everything was 0",
          "It took longer than the first",
        ],
        answer: 1,
        explain: "The connection was already open and encrypted, so no new TCP or TLS handshake: just the request round trip.",
      },
    ],
  },
};
