import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const backpressure: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Why is an unlimited queue dangerous under overload?",
        options: [
          "Queues are slow",
          "Waits grow until callers time out, and the service keeps doing work nobody is waiting for",
          "Queues lose messages",
          "It uses too little memory",
        ],
        answer: 1,
        explain: "Throughput stays high but goodput (work done in time) collapses.",
      },
      {
        id: "k2",
        prompt: "What is load shedding?",
        options: ["Adding servers", "Quickly rejecting work you can't handle in time, often lowest priority first", "Deleting old data", "Caching responses"],
        answer: 1,
        explain: "A fast 'no' keeps the service effective for the work it accepts.",
      },
      {
        id: "k3",
        prompt: "How does back pressure differ from load shedding?",
        options: ["They're identical", "Back pressure signals upstream so senders slow down; shedding just drops the excess", "Back pressure adds more queues", "Shedding only works with Kafka"],
        answer: 1,
        explain: "Shedding protects the service; back pressure fixes the flow at its source.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "During the surge with an unbounded queue, what happens to requests answered in time?",
        options: ["They rise with the load", "They collapse, because most requests wait past the timeout", "They stay the same", "They double"],
        answer: 1,
        explain: "The service is busy, but mostly on requests whose callers already gave up.",
      },
      {
        id: "c2",
        prompt: "With a bounded queue of 8, what happens to a request that arrives when the queue is full?",
        options: ["It waits anyway", "It gets an immediate 503", "It's processed first", "It's lost silently"],
        answer: 1,
        explain: "A fast rejection beats a slow timeout: the client can retry or show a message.",
      },
      {
        id: "c3",
        prompt: "With priority shedding, which requests are dropped first?",
        options: ["Checkout", "Analytics, then feed refreshes; checkout is protected", "The oldest requests", "Random ones"],
        answer: 1,
        explain: "Drop what matters least so what matters most keeps working.",
      },
    ],
  },
};
