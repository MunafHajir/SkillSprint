import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const sharding: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "What does sharding give you that replication doesn't?",
        options: [
          "More copies of the same data",
          "Each machine holds only part of the data, so writes and storage are split too",
          "Faster single queries",
          "Automatic backups",
        ],
        answer: 1,
        explain: "Replicas all hold everything. Shards split the data, which spreads writes and storage.",
      },
      {
        id: "k2",
        prompt: "Why is hashing the shard key popular?",
        options: ["It keeps range queries on one shard", "It spreads keys evenly across shards", "It never needs data to move", "It makes joins easy"],
        answer: 1,
        explain: "A good hash scatters keys evenly. The trade-offs: range queries hit every shard, and changing N moves most keys.",
      },
      {
        id: "k3",
        prompt: "Snip shards by user_id. Which query is the most expensive?",
        options: ["Show Mo's photos", "Show Mo's profile", "Find every user named Sam", "Add a photo for Mo"],
        answer: 2,
        explain: "Name isn't the shard key, so every shard has to be asked and the answers merged.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Users are split by first letter (A–I, J–R, S–Z). Many more names start with A–I. What happens?",
        options: ["All shards get equal load", "The A–I shard holds and serves more than the others", "The S–Z shard is busiest", "The app refuses names starting with A"],
        answer: 1,
        explain: "Ranges follow the data, and real data is rarely even.",
      },
      {
        id: "c2",
        prompt: "Users are hashed evenly across 3 shards, then one user gets 45% of all requests. Predict the load.",
        options: ["Still even, thanks to the hash", "The shard holding that user runs hot while the others idle", "The requests are spread across all shards", "Every shard slows down equally"],
        answer: 1,
        explain: "Hashing spreads keys, not traffic. A hot key needs extra help such as caching.",
      },
      {
        id: "c3",
        prompt: "With hash % N, Snip goes from 3 shards to 4. Roughly how many users must move?",
        options: ["None", "About a quarter", "Most of them", "Exactly one"],
        answer: 2,
        explain: "Changing N changes the answer of hash % N for most keys. Consistent hashing reduces this to about 1/N.",
      },
    ],
  },
};
