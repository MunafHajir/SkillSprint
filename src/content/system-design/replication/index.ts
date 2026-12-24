import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const replication: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "In leader–follower replication, where do writes go?",
        options: ["To any replica", "Only to the leader, which copies them to the followers", "Only to the followers", "To a cache first"],
        answer: 1,
        explain: "One home for writes keeps them ordered. Reads can be spread across followers.",
      },
      {
        id: "k2",
        prompt: "What is replication lag?",
        options: [
          "The time a follower takes to receive and apply a change the leader already has",
          "The time to restart a crashed server",
          "The delay between a user and the load balancer",
          "How long backups take",
        ],
        answer: 0,
        explain: "Until a follower catches up, it serves slightly old data.",
      },
      {
        id: "k3",
        prompt: "What's the main risk of asynchronous replication when the leader crashes?",
        options: [
          "Reads become slower forever",
          "The last writes that weren't copied yet can be lost",
          "Every follower crashes too",
          "Users must log in again",
        ],
        answer: 1,
        explain: "The leader said \"saved\" before any follower had the change. If it dies right then, the change dies with it.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Lag is 400 ms and Mo reloads 100 ms after posting, reading from a follower. Predict what Mo sees.",
        options: ["The new photo", "The feed without the new photo", "An error", "A blank page"],
        answer: 1,
        explain: "The follower hasn't received the copy yet, so it serves the older feed.",
      },
      {
        id: "c2",
        prompt: "Read-your-own-writes is on. Why does Mo now see the photo straight away?",
        options: ["Lag disappears", "Mo's reads go to the leader, which already has the photo", "The photo is cached in the browser", "Followers copy faster"],
        answer: 1,
        explain: "Only Mo's reads move to the leader for a short time; everyone else still reads from followers.",
      },
      {
        id: "c3",
        prompt: "With synchronous replication to follower 1, the leader crashes right after saying \"saved\". What happens to the photo?",
        options: ["It's lost", "It survives: follower 1 already had it and becomes the new leader", "It's only on follower 2", "It reappears when the leader is fixed"],
        answer: 1,
        explain: "\"Saved\" was only sent after follower 1 confirmed, so the promoted follower has it. The cost was a slower write.",
      },
    ],
  },
};
