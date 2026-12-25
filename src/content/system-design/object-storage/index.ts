import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

export const objectStorage: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "Why not save uploaded photos on the app server's own disk?",
        options: [
          "Disks can't store images",
          "Other servers can't see the file, the disk fills up, and the photos die with the server",
          "It's too fast",
          "Browsers refuse files from disks",
        ],
        answer: 1,
        explain: "Files on one server's disk are hidden state, which breaks stateless servers.",
      },
      {
        id: "k2",
        prompt: "What does the database store for each photo when the file lives in object storage?",
        options: ["The whole image", "The object's key, such as photos/mo/7.jpg, plus details like caption and owner", "Nothing", "A copy of the bucket"],
        answer: 1,
        explain: "Small facts in the database, big bytes in the bucket.",
      },
      {
        id: "k3",
        prompt: "What is a pre-signed URL?",
        options: [
          "A permanent public link to the bucket",
          "A short-lived link that allows one specific upload or download without the server handling the bytes",
          "A URL shortener",
          "A link to the CDN",
        ],
        answer: 1,
        explain: "The server signs permission for one action on one key, so the browser can talk to the bucket directly.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Photos are saved on server 1's disk. A friend's request lands on server 2. Predict what they see.",
        options: ["The photo", "A missing image (404)", "A copy fetched from server 1 automatically", "The photo from the CDN"],
        answer: 1,
        explain: "Server 2 has no such file. Only server 1 does.",
      },
      {
        id: "c2",
        prompt: "Uploading through the server vs with a signed URL: how many megabytes pass through the app server for one 8 MB photo?",
        options: ["8 vs 8", "16 vs about 0 (only tiny requests)", "0 vs 16", "8 vs 16"],
        answer: 1,
        explain: "Through the server, the photo comes in and goes out again. Direct upload skips the server entirely.",
      },
      {
        id: "c3",
        prompt: "One of the bucket's three zones fails. What happens to Mo's photo?",
        options: ["It's lost", "It's still served from a copy in another zone", "It's moved to an app server", "Uploads stop forever"],
        answer: 1,
        explain: "Object storage keeps several copies in separate places precisely so one failure loses nothing.",
      },
    ],
  },
};
