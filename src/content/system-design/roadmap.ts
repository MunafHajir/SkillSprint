import type { Category } from "../types";

// Order matters: it is the recommended path (docs/SPEC.md §4, docs/ROADMAP-RESEARCH.md §3).
// Slugs are stored in learners' progress: never rename a slug once shipped.
export const systemDesign: Category = {
  slug: "system-design",
  title: "System Design",
  tagline: "From a single server to systems that serve millions.",
  emoji: "🏗️",
  available: true,
  stages: [
    { number: 1, title: "Foundations" },
    { number: 2, title: "Scaling the web tier" },
    { number: 3, title: "Data" },
    { number: 4, title: "Services talking to services" },
    { number: 5, title: "Reliability" },
    { number: 6, title: "The design method" },
    { number: 7, title: "Design problems" },
  ],
  topics: [
    { stage: 1, slug: "what-is-a-server", title: "What is a server?", summary: "A computer that waits for requests and answers them.", layers: ["knowledge", "concept", "skill"] },
    { stage: 1, slug: "what-is-a-network", title: "What is a network?", summary: "IP addresses, ports and packets.", layers: ["knowledge", "concept"] },
    { stage: 1, slug: "request-journey", title: "How a request travels", summary: "Follow one request from client to server and back.", layers: ["knowledge", "concept", "skill"] },
    { stage: 1, slug: "dns", title: "DNS", summary: "Turning a name into an IP address.", layers: ["knowledge", "concept", "skill"] },
    { stage: 1, slug: "http-https", title: "HTTP & HTTPS", summary: "The language of the web, and what TLS adds.", layers: ["knowledge", "concept", "skill"] },

    { stage: 2, slug: "latency-throughput", title: "Latency & throughput", summary: "How fast vs how much.", layers: ["knowledge", "concept"] },
    { stage: 2, slug: "scaling-up-vs-out", title: "Scaling up vs out", summary: "A bigger machine, or more machines?", layers: ["knowledge", "concept"] },
    { stage: 2, slug: "load-balancing", title: "Load balancing", summary: "Spreading traffic across servers.", layers: ["knowledge", "concept", "skill"] },
    { stage: 2, slug: "caching", title: "Caching", summary: "Remembering answers so you don't redo work.", layers: ["knowledge", "concept", "skill"] },
    { stage: 2, slug: "cdns", title: "CDNs", summary: "Putting content close to users.", layers: ["knowledge", "concept"] },
    { stage: 2, slug: "stateless-sessions", title: "Stateless servers & sessions", summary: "Why a login breaks when you add servers, and how to fix it.", layers: ["knowledge", "concept", "skill"] },
    { stage: 2, slug: "reverse-proxy-gateway", title: "Reverse proxies & API gateways", summary: "One front door for TLS, routing, auth and limits.", layers: ["knowledge", "concept"] },

    { stage: 3, slug: "sql-vs-nosql", title: "SQL vs NoSQL", summary: "Picking the right kind of database.", layers: ["knowledge", "concept"] },
    { stage: 3, slug: "indexes", title: "Indexes", summary: "Finding rows without reading them all.", layers: ["knowledge", "concept", "skill"] },
    { stage: 3, slug: "transactions", title: "Transactions & isolation", summary: "Two people buy the last ticket at the same time.", layers: ["knowledge", "concept", "skill"] },
    { stage: 3, slug: "replication", title: "Replication", summary: "Copies of data for safety and speed.", layers: ["knowledge", "concept"] },
    { stage: 3, slug: "sharding", title: "Sharding", summary: "Splitting data across machines.", layers: ["knowledge", "concept"] },
    { stage: 3, slug: "consistent-hashing", title: "Consistent hashing", summary: "Adding a server without moving every key.", layers: ["knowledge", "concept", "skill"] },
    { stage: 3, slug: "cap-theorem", title: "CAP & consistency models", summary: "What you give up when the network breaks.", layers: ["knowledge", "concept"] },
    { stage: 3, slug: "unique-ids", title: "Unique IDs at scale", summary: "Making IDs that never collide across machines.", layers: ["knowledge", "concept", "skill"] },
    { stage: 3, slug: "object-storage", title: "Object storage & big files", summary: "Where photos and videos really live.", layers: ["knowledge", "concept"] },

    { stage: 4, slug: "api-styles", title: "API styles: REST, gRPC, GraphQL", summary: "Three ways for programs to ask each other for things.", layers: ["knowledge", "concept"] },
    { stage: 4, slug: "monolith-vs-microservices", title: "Monolith vs microservices", summary: "One big app, or many small ones?", layers: ["knowledge", "concept"] },
    { stage: 4, slug: "retries-idempotency", title: "Timeouts, retries & idempotency", summary: "Retrying safely without doing things twice.", layers: ["knowledge", "concept", "skill"] },
    { stage: 4, slug: "message-queues", title: "Message queues", summary: "Doing work later, reliably.", layers: ["knowledge", "concept", "skill"] },
    { stage: 4, slug: "pub-sub", title: "Pub/sub & event-driven design", summary: "One event, many listeners.", layers: ["knowledge", "concept"] },
    { stage: 4, slug: "realtime", title: "Realtime: polling, SSE, WebSockets", summary: "Pushing updates to users the moment they happen.", layers: ["knowledge", "concept", "skill"] },

    { stage: 5, slug: "availability-slos", title: "Availability, SLOs & the nines", summary: "What 99.99% really means.", layers: ["knowledge", "concept"] },
    { stage: 5, slug: "redundancy-failover", title: "Redundancy & failover", summary: "A spare that takes over when something dies.", layers: ["knowledge", "concept"] },
    { stage: 5, slug: "rate-limiting", title: "Rate limiting", summary: "Protecting servers from too many requests.", layers: ["knowledge", "concept", "skill"] },
    { stage: 5, slug: "circuit-breakers", title: "Circuit breakers & bulkheads", summary: "Stopping one slow service from taking down the rest.", layers: ["knowledge", "concept", "skill"] },
    { stage: 5, slug: "backpressure", title: "Back pressure & load shedding", summary: "Staying alive when there's more work than capacity.", layers: ["knowledge", "concept"] },
    { stage: 5, slug: "observability", title: "Observability: logs, metrics, traces", summary: "Finding out what's slow and why.", layers: ["knowledge", "concept", "skill"] },

    { stage: 6, slug: "requirements-tradeoffs", title: "Requirements & trade-offs", summary: "Turning a vague idea into a clear brief.", layers: ["knowledge", "skill"] },
    { stage: 6, slug: "estimation", title: "Back-of-the-envelope estimation", summary: "From users to servers with quick maths.", layers: ["knowledge", "concept", "skill"] },

    { stage: 7, slug: "url-shortener", title: "Design: URL shortener", summary: "IDs, caching, an index and a rate limit.", layers: ["concept", "skill"], isCapstone: true },
    { stage: 7, slug: "news-feed", title: "Design: news feed", summary: "Fan-out on write vs read, and the celebrity problem.", layers: ["concept", "skill"], isCapstone: true },
    { stage: 7, slug: "chat-app", title: "Design: chat app", summary: "WebSockets, presence and message ordering.", layers: ["concept", "skill"], isCapstone: true },
    { stage: 7, slug: "ticket-booking", title: "Design: ticket booking", summary: "Seat holds, locking and flash-sale load.", layers: ["concept", "skill"], isCapstone: true },
    { stage: 7, slug: "video-streaming", title: "Design: video upload & streaming", summary: "Storage, transcoding, CDN and adaptive bitrate.", layers: ["concept", "skill"], isCapstone: true },
  ],
};
