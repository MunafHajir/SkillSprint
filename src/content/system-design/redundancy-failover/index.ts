import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const redundancyFailover: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "In active-passive failover, roughly how long are users affected?",
        options: ["Zero time", "Detection time plus promotion time", "Exactly one heartbeat", "As long as the old primary is down"],
        answer: 1,
        explain: "First the standby must notice, then it must take over.",
      },
      {
        id: "k2",
        prompt: "What's a key requirement of active-active?",
        options: ["Only one node may serve traffic", "Every node must have enough headroom to absorb the others' load when one fails", "A cold standby", "Manual failover"],
        answer: 1,
        explain: "Two nodes each at 70% can't take over each other's traffic.",
      },
      {
        id: "k3",
        prompt: "What is split brain?",
        options: ["A crashed primary", "Two nodes both acting as primary after a network break, accepting conflicting writes", "A slow heartbeat", "Two replicas with the same data"],
        answer: 1,
        explain: "Quorum or fencing make sure only one node can ever be primary.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Hot standby, heartbeats every second, failover after 3 missed. The primary dies. When can requests succeed again?",
        options: ["Instantly", "After about 3 s to detect plus a moment to promote", "After a person fixes the primary", "After an hour"],
        answer: 1,
        explain: "Detection takes about 3 heartbeats, promotion about a second for a hot standby.",
      },
      {
        id: "c2",
        prompt: "The link between A and B breaks but A is fine. Without a witness, what does B do?",
        options: ["Nothing", "Promotes itself, creating a second primary", "Shuts down", "Forwards writes to A"],
        answer: 1,
        explain: "From B's side, missing heartbeats look exactly like a dead primary.",
      },
      {
        id: "c3",
        prompt: "With a witness, why does B stay a standby during the network break?",
        options: ["The witness is faster", "B can't get a majority: the witness can still see A, so B is outvoted", "A shuts B down", "Heartbeats resume"],
        answer: 1,
        explain: "Majority rule means only one side of a split can be primary.",
      },
    ],
  },
};
