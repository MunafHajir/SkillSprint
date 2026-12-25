import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const capTheorem: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What is a network partition?",
        options: ["A server crashing", "Parts of a system are running but can't talk to each other", "A database split into shards", "A slow disk"],
        answer: 1,
        explain: "Both sides are alive, but the link between them is broken, so they can't coordinate.",
      },
      {
        id: "k2",
        prompt: "During a partition, what does a CP system do on the cut-off side?",
        options: ["Accepts writes and merges later", "Returns errors (or waits) rather than risk conflicting data", "Deletes the data", "Switches to a cache"],
        answer: 1,
        explain: "It keeps the data consistent by giving up availability on the side that can't coordinate.",
      },
      {
        id: "k3",
        prompt: "What does PACELC add to CAP?",
        options: [
          "Nothing, it's the same",
          "Even without a partition, you trade latency against consistency",
          "Partitions never happen in the cloud",
          "You can have all three at once",
        ],
        answer: 1,
        explain: "Keeping regions perfectly in step makes every write wait for a cross-region round trip.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Consistent mode, no partition. Why does Ana's write take much longer than in available mode?",
        options: ["Frankfurt's disk is slow", "It must reach the leader in Mumbai and be confirmed across regions before she gets an answer", "It's retried three times", "Available mode skips saving"],
        answer: 1,
        explain: "Strong consistency across regions costs cross-region round trips on every write.",
      },
      {
        id: "c2",
        prompt: "The cable is cut and the system prefers availability. Mo and Ana both edit the caption. What do they see?",
        options: ["Both see Mo's edit", "Each sees their own edit: the regions disagree", "Both get errors", "Both see the old caption"],
        answer: 1,
        explain: "Each region accepted its local write, so the copies diverged.",
      },
      {
        id: "c3",
        prompt: "After the cable is fixed in available mode, with last write wins, what happens to the earlier edit?",
        options: ["It's kept alongside the other", "It's silently replaced by the later edit everywhere", "The user is asked to choose", "Both edits are deleted"],
        answer: 1,
        explain: "Last write wins is simple but throws the losing write away. Merging or asking the user avoids that.",
      },
    ],
  },
};
