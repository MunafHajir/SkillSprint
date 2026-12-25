import type { TopicContent } from "@/content/types";
import Knowledge from "./knowledge.mdx";
import Scene from "./Scene";

// Lab code below was run on Node 26 before shipping: defaults give 23 uploads/s, 5,787 views/s (250:1),
// 17,431 peak req/s, 4.0 TB/day, 7.3 PB over 5 years, 92.6 Gbit/s, 35 servers. photoMB 0.5 → 1.0 TB/day,
// 23.1 Gbit/s; 100M users → 349 servers.
const ESTIMATE_JS = `// estimate.js: back-of-the-envelope numbers for Snip. Change the inputs, run it again.
const input = {
  dailyUsers: 10_000_000,
  uploadsPerUserPerDay: 0.2, // 1 in 5 users uploads a photo each day
  viewsPerUserPerDay: 50, // photos viewed per user per day
  photoMB: 2, // average stored size (with thumbnails)
  peakFactor: 3, // busiest hour vs the average
  yearsToKeep: 5,
  requestsPerServerPerSec: 500, // what one app server handles comfortably
};

const DAY = 86_400; // seconds in a day (round it to 100,000 in your head)
const uploadsPerDay = input.dailyUsers * input.uploadsPerUserPerDay;
const viewsPerDay = input.dailyUsers * input.viewsPerUserPerDay;
const writeQps = uploadsPerDay / DAY;
const readQps = viewsPerDay / DAY;
const peakQps = (writeQps + readQps) * input.peakFactor;
const storagePerDayTB = (uploadsPerDay * input.photoMB) / 1_000_000;
const storageTotalPB = (storagePerDayTB * 365 * input.yearsToKeep) / 1000;
const egressGbps = (readQps * input.photoMB * 8) / 1000; // views × size, in gigabits per second
const servers = Math.ceil(peakQps / input.requestsPerServerPerSec);

const fmt = (n) => (n >= 100 ? Math.round(n).toLocaleString("en-US") : n.toFixed(1));
console.log(\`uploads per second   \${fmt(writeQps)} (average)\`);
console.log(\`views per second     \${fmt(readQps)} (average)\`);
console.log(\`read : write         \${fmt(readQps / writeQps)} : 1\`);
console.log(\`peak requests/s      \${fmt(peakQps)}\`);
console.log(\`new storage per day  \${fmt(storagePerDayTB)} TB\`);
console.log(\`storage for \${input.yearsToKeep} years  \${fmt(storageTotalPB)} PB\`);
console.log(\`download bandwidth   \${fmt(egressGbps)} Gbit/s (average, before any CDN)\`);
console.log(\`app servers at peak  \${servers} (plus spares for failures)\`);`;

export const estimation: TopicContent = {
  knowledge: {
    type: "knowledge",
    Content: Knowledge,
    check: [
      {
        id: "k1",
        prompt: "A feature gets 50 million requests a day. Roughly how many per second on average?",
        options: ["About 50", "About 500", "About 5,000", "About 50,000"],
        answer: 1,
        explain: "50,000,000 ÷ ~100,000 seconds ≈ 500 per second.",
      },
      {
        id: "k2",
        prompt: "What's the goal of a back-of-the-envelope estimate?",
        options: ["An exact budget", "The right order of magnitude, to see which parts of the design matter", "A benchmark", "A contract with users"],
        answer: 1,
        explain: "10 vs 100 vs 1,000 changes the design; 20% doesn't.",
      },
      {
        id: "k3",
        prompt: "Snip has 250 reads for every write. What does that tell you?",
        options: ["Optimise uploads first", "Spend design effort on the read path: caching, CDNs, replicas", "Add more write servers", "Nothing useful"],
        answer: 1,
        explain: "The dominant number shows where the design should focus.",
      },
    ],
  },
  concept: {
    type: "concept",
    Scene,
    check: [
      {
        id: "c1",
        prompt: "Photos shrink from 2 MB to 0.5 MB. What happens to storage and bandwidth?",
        options: ["Nothing", "Both drop to about a quarter", "Storage drops, bandwidth rises", "Both double"],
        answer: 1,
        explain: "Both scale directly with photo size.",
      },
      {
        id: "c2",
        prompt: "Daily users grow 10×. Roughly how many app servers are needed at peak?",
        options: ["The same", "About 10× as many", "About 100× as many", "Fewer"],
        answer: 1,
        explain: "Requests grow with users, so servers do too: about 35 becomes about 350.",
      },
      {
        id: "c3",
        prompt: "Why is the peak factor important for sizing servers?",
        options: ["It isn't", "Servers must handle the busiest hour, not the daily average", "It affects storage", "It sets the photo size"],
        answer: 1,
        explain: "Size for peak load (plus spares), or the busiest hour is when you fall over.",
      },
    ],
  },
  skill: {
    type: "skill",
    intro:
      "Turn assumptions into numbers with a tiny calculator, then change one assumption at a time and see what moves. You need Node.js and one terminal. Takes about 10 minutes. Try each estimate in your head first, then check it with the script.",
    steps: [
      {
        title: "Save the calculator",
        body: "Make a new folder and save this as estimate.js. All the assumptions are at the top in one object.",
        code: ESTIMATE_JS,
      },
      {
        title: "Estimate first, then run",
        body: "Before running, guess uploads per second and app servers at peak using the 100,000-seconds-a-day trick. Then run it and compare.",
        code: "node estimate.js",
      },
      {
        title: "Smaller photos",
        body: "Change photoMB from 2 to 0.5 and run it again. Which lines changed, and by how much?",
        code: "node estimate.js",
      },
      {
        title: "Ten times the users",
        body: "Put photoMB back to 2 and change dailyUsers to 100_000_000. Run it again and look at peak requests per second and app servers.",
        code: "node estimate.js",
      },
    ],
    check: [
      {
        id: "s1",
        prompt: "With the default inputs, about how many app servers does Snip need at peak?",
        options: ["3", "35", "350", "3,500"],
        answer: 1,
        explain: "About 17,400 requests per second at peak ÷ 500 per server ≈ 35, plus spares.",
      },
      {
        id: "s2",
        prompt: "With 0.5 MB photos, what did new storage per day become?",
        options: ["4.0 TB", "2.0 TB", "1.0 TB", "0.5 TB"],
        answer: 2,
        explain: "A quarter of the size means a quarter of the storage: 4 TB becomes 1 TB a day.",
      },
      {
        id: "s3",
        prompt: "With 100 million daily users, about how many app servers at peak?",
        options: ["35", "About 350", "About 3,500", "About 100"],
        answer: 1,
        explain: "Ten times the users, ten times the requests: about 349 servers.",
      },
    ],
  },
};
