import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const latencyThroughput: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "A server has 4 slots and each request needs 0.2 s of work. What is its capacity?",
        options: ["0.8 req/s", "5 req/s", "20 req/s", "4 req/s"],
        answer: 2,
        explain: "Each slot finishes 1 ÷ 0.2 = 5 requests per second; 4 slots finish 20.",
      },
      {
        id: "k2",
        prompt: "Your p50 latency is 120 ms and your p95 is 2.4 s. What does that tell you?",
        options: [
          "Most requests are slow",
          "Typical requests are fast, but 1 in 20 is very slow",
          "The average is 2.4 s",
          "The server is down 5% of the time",
        ],
        answer: 1,
        explain: "Half are under 120 ms, but the slowest 5% take over 2.4 s. The tail is what users complain about.",
      },
      {
        id: "k3",
        prompt: "Which change raises throughput but does NOT make a single request faster on a quiet server?",
        options: ["Making the code do less work", "Adding more slots or servers", "Moving the server closer to users", "Fewer round trips"],
        answer: 1,
        explain: "Parallelism lets you finish more per second; a lone request still takes as long as before.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Capacity is 4 req/s and 6 req/s keep arriving. What happens over the next minute?",
        options: [
          "Throughput rises to 6 req/s",
          "Throughput stays at about 4 req/s while the queue and latency keep growing",
          "Latency stays the same, some requests are just slower",
          "The server speeds up to keep up",
        ],
        answer: 1,
        explain: "The extra 2 req/s pile up every second. The server can't finish more than its capacity.",
      },
      {
        id: "c2",
        prompt: "The server is overloaded. You double the slots but keep the work per request the same. What happens to p95 latency?",
        options: [
          "It drops a lot, because the queue drains",
          "It doubles",
          "Nothing, slots only affect throughput",
          "It drops to zero",
        ],
        answer: 0,
        explain: "Most of the latency was waiting in the queue. With capacity above the arrival rate, the queue empties.",
      },
      {
        id: "c3",
        prompt: "At 3 req/s on a 4 req/s server, latency is fine. At 3.9 req/s it gets spiky. Why?",
        options: [
          "The server slows down when it's warm",
          "Requests don't arrive evenly, so near capacity some arrive while all slots are busy and must wait",
          "The network gets slower",
          "p95 is calculated differently at higher rates",
        ],
        answer: 1,
        explain: "Close to capacity there's no slack: any burst has to queue. That's why teams aim to run well below 100%.",
      },
    ],
  },
};
