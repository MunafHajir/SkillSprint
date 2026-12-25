import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const pubSub: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "How does pub/sub differ from a plain work queue?",
        options: [
          "It's the same thing",
          "A queue gives each message to one worker; pub/sub gives every subscriber its own copy",
          "Pub/sub only works with one subscriber",
          "Queues are faster",
        ],
        answer: 1,
        explain: "Queues share work; pub/sub spreads news. Each subscription is often a queue of its own.",
      },
      {
        id: "k2",
        prompt: "What does the publisher need to know about subscribers?",
        options: ["Their addresses", "Nothing: it publishes to a topic", "How fast they are", "Their database schemas"],
        answer: 1,
        explain: "That's the loose coupling: new subscribers can appear without changing the publisher.",
      },
      {
        id: "k3",
        prompt: "When is a direct call still the better choice?",
        options: ["Announcing that a photo was uploaded", "When you need an answer right now, like checking a password", "Counting uploads for analytics", "Never"],
        answer: 1,
        explain: "Events announce facts; requests ask questions that need an immediate answer.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "With direct calls, notifications are down. Predict what happens to uploads.",
        options: ["They succeed", "They fail after waiting for notifications to time out", "Only thumbnails fail", "They're queued automatically"],
        answer: 1,
        explain: "The upload depends on every service it calls, so one down service breaks it.",
      },
      {
        id: "c2",
        prompt: "With pub/sub, notifications are down. What happens to their events?",
        options: ["They're lost", "They wait in notifications' subscription and are delivered when it's back", "They go to search instead", "Uploads fail"],
        answer: 1,
        explain: "The broker holds each subscriber's copies until it can take them.",
      },
      {
        id: "c3",
        prompt: "Adding moderation with pub/sub requires changing…",
        options: ["The upload service", "Nothing in the upload service: moderation just subscribes", "Every other subscriber", "The users' apps"],
        answer: 1,
        explain: "The publisher doesn't know or care who's listening.",
      },
    ],
  },
};
