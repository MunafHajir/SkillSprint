import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const dns: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What does a recursive resolver do?",
        options: [
          "Stores the official records for every domain",
          "Takes your lookup and asks root, TLD and authoritative servers for you, caching the answer",
          "Encrypts your traffic",
          "Hosts websites",
        ],
        answer: 1,
        explain: "The resolver does the legwork for you and caches answers so the next lookup is quick.",
      },
      {
        id: "k2",
        prompt: "With an empty cache, in which order does the resolver ask servers about example.com?",
        options: [
          "Authoritative → .com TLD → root",
          ".com TLD → root → authoritative",
          "Root → .com TLD → example.com's authoritative server",
          "It asks all of them at once",
        ],
        answer: 2,
        explain: "Each level only knows who to ask next: root points to .com, .com points to example.com's name server.",
      },
      {
        id: "k3",
        prompt: "You moved your site to a new IP. The A record had a TTL of 3600. Why do some users still reach the old server?",
        options: [
          "Their browsers don't support DNS",
          "Their resolvers cached the old answer and may keep it for up to an hour",
          "DNS changes take exactly 24 hours everywhere",
          "The old server is copying itself",
        ],
        answer: 1,
        explain: "Cached answers are used until their TTL runs out. That's why teams lower the TTL before a move.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "TTL is 120 s and the laptop looks up example.com about every 30 s. Predict the pattern.",
        options: [
          "Every lookup goes to root, .com and the authoritative server",
          "One full lookup, then a few answered from the resolver's cache, then a full lookup again after it expires",
          "Only the first lookup works",
          "All lookups are answered from cache forever",
        ],
        answer: 1,
        explain: "The answer is cached for 120 s, so the lookups in that window are cache hits. After that, it goes all the way round again.",
      },
      {
        id: "c2",
        prompt: "You set the TTL to 5 s, with lookups every 30 s. Predict what the resolver does.",
        options: [
          "Answers everything from cache",
          "Goes all the way to root, .com and the authoritative server for every lookup",
          "Refuses lookups",
          "Asks only the root server",
        ],
        answer: 1,
        explain: "The cached answer always expires before the next lookup, so there are no cache hits.",
      },
      {
        id: "c3",
        prompt: "example.com's name server goes down, but the resolver has a fresh cached answer. Predict what users see.",
        options: [
          "Lookups fail immediately",
          "Lookups keep working until the cached answer's TTL runs out, then they fail",
          "Lookups keep working forever",
          "The resolver picks another IP at random",
        ],
        answer: 1,
        explain: "The cache buys time equal to the remaining TTL. After that, nobody can give a fresh answer.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Ask real DNS servers yourself. nslookup is built into Windows, macOS and Linux; dig comes with macOS and most Linux systems (on Windows, use WSL). Takes about 10 minutes.",
    steps: [
      {
        title: "Look up a name",
        body: "Ask your resolver for example.com. The first lines show which resolver answered (\"Server\" and \"Address\"). Read the line just above the answer too.",
        code: "nslookup example.com",
      },
      {
        title: "Find who receives email",
        body: "Ask for MX records instead of addresses. Each mail server has a preference number.",
        code: "nslookup -type=MX gmail.com",
      },
      {
        title: "Follow an alias",
        body: "Look up www.github.com and read the whole answer carefully: which name does the address actually belong to?",
        code: "nslookup www.github.com",
      },
      {
        title: "Watch the TTL count down",
        body: "Show the TTL of the answer. Run it, wait about 10 seconds, then run it again and compare the TTL numbers. In nslookup -debug, look for lines with \"ttl =\". In dig, the TTL is the number after the name in the ANSWER SECTION.",
        code: "# Windows\nnslookup -debug example.com\n\n# macOS / Linux / WSL\ndig example.com\n\n# PowerShell alternative (TTL column)\nResolve-DnsName example.com",
      },
      {
        title: "Optional: walk the hierarchy yourself",
        body: "On macOS, Linux or WSL, dig can skip your resolver and do the root → TLD → authoritative walk itself, printing each step.",
        code: "dig +trace example.com",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "nslookup example.com printed \"Non-authoritative answer\". What does that mean?",
        options: [
          "The answer is probably wrong",
          "The answer came from your resolver (often from its cache), not straight from example.com's own name server",
          "example.com has no DNS records",
          "Your internet connection is broken",
        ],
        answer: 1,
        explain: "Your resolver relayed the answer, usually from cache. Only example.com's own name servers give authoritative answers.",
      },
      {
        id: "s2",
        prompt: "What happened to the TTL when you ran the lookup again about 10 seconds later?",
        options: [
          "It stayed exactly the same",
          "It went down by about the time you waited (or jumped back up if the cache had just refreshed)",
          "It doubled",
          "It disappeared",
        ],
        answer: 1,
        explain: "The resolver counts down the TTL on its cached copy. When it reaches 0 it fetches a fresh answer with a full TTL.",
      },
      {
        id: "s3",
        prompt: "What did the answer for www.github.com show?",
        options: [
          "An error: www.github.com doesn't exist",
          "www.github.com listed as an alias of github.com, with github.com's address",
          "A different IP from github.com with no mention of an alias",
          "Only an IPv6 address",
        ],
        answer: 1,
        explain: "www.github.com is a CNAME: an alias. The resolver follows it to github.com and returns that name's address.",
      },
    ],
  },
};
