import type { Category } from "../types";

// Order matters: it is the recommended path (docs/SPEC.md §4).
export const systemDesign: Category = {
  slug: "system-design",
  title: "System Design",
  tagline: "From a single server to systems that serve millions.",
  emoji: "🏗️",
  available: true,
  stages: [
    { number: 1, title: "Foundations" },
    { number: 2, title: "Scaling" },
    { number: 3, title: "Data" },
    { number: 4, title: "Reliability & async" },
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

    { stage: 3, slug: "sql-vs-nosql", title: "SQL vs NoSQL", summary: "Picking the right kind of database.", layers: ["knowledge", "concept"] },
    { stage: 3, slug: "indexes", title: "Indexes", summary: "Finding rows without reading them all.", layers: ["knowledge", "concept", "skill"] },
    { stage: 3, slug: "replication", title: "Replication", summary: "Copies of data for safety and speed.", layers: ["knowledge", "concept"] },
    { stage: 3, slug: "sharding", title: "Sharding", summary: "Splitting data across machines.", layers: ["knowledge", "concept"] },
    { stage: 3, slug: "cap-theorem", title: "CAP theorem", summary: "What you give up when the network breaks.", layers: ["knowledge", "concept"] },

    { stage: 4, slug: "message-queues", title: "Message queues", summary: "Doing work later, reliably.", layers: ["knowledge", "concept", "skill"] },
    { stage: 4, slug: "rate-limiting", title: "Rate limiting", summary: "Protecting servers from too many requests.", layers: ["knowledge", "concept", "skill"] },
    { stage: 4, slug: "url-shortener", title: "Capstone: design a URL shortener", summary: "Put it all together.", layers: ["skill"], isCapstone: true },
  ],
};
