import type { Board, CaseStudyContent, Hop } from "../types";

// Facts checked against Instagram's / Meta's own pages, and Twitter's public talk on timelines (see `sources`).
// Instagram hasn't published its exact feed-storage recipe, so the story says so and shows the widely
// described approach.

const T = 800;
const hop = (from: string, to: string, label: string, at: number, kind: Hop["kind"] = "request", extra: Partial<Hop> = {}): Hop => ({ from, to, label, at, dur: T, kind, ...extra });

const list = (rows: Board["rows"]): Board => ({ id: "list", x: 20, y: 262, w: 240, title: "Lena's feed list", rows });
const shown = (rows: Board["rows"]): Board => ({ id: "shown", x: 690, y: 262, w: 215, title: "Lena's screen", rows });

export const instagramFeed: CaseStudyContent = {
  hook: "Lena opens Instagram on the bus. In under a second she sees her friend Jo's beach photo, and a post from a pop star with 300 million followers, shared two minutes ago.",
  nodes: [
    { id: "lena", x: 90, y: 150, icon: "📱", label: "Lena's phone", sub: "follows 400 accounts" },
    { id: "feed", x: 330, y: 150, icon: "⚙️", label: "Feed service", sub: "builds the feed", brand: true },
    { id: "lists", x: 580, y: 55, icon: "⚡", label: "Feed lists", sub: "one per user, in memory" },
    { id: "posts", x: 580, y: 290, icon: "🗄️", label: "Posts", sub: "every post, by id" },
    { id: "fanout", x: 830, y: 150, icon: "📨", label: "Fan-out workers", sub: "run after each post" },
  ],
  links: [
    ["lena", "feed"],
    ["feed", "lists"],
    ["feed", "posts"],
    ["fanout", "lists"],
    ["fanout", "posts"],
  ],
  beats: [
    {
      title: "Lena opens the app",
      lines: [
        "Lena follows 400 accounts. Her feed needs their newest posts, picked and ordered, before the bus reaches the next stop.",
        "The feed service reads a ready-made list of post IDs for Lena, fetches those posts, and sends them down.",
      ],
      scene: {
        dim: ["fanout"],
        hops: [hop("lena", "feed", "open feed", 0), hop("feed", "lists", "Lena's list?", T), hop("lists", "feed", "[p91, p88, p85…]", 2 * T, "response"), hop("feed", "posts", "get p91, p88…", 3 * T), hop("posts", "feed", "posts", 4 * T, "response"), hop("feed", "lena", "feed", 5 * T, "response")],
        boards: [list([{ text: "p91 (Jo), p88, p85 …", tone: "info" }]), shown([{ text: "Jo's beach photo", tone: "ok", at: 6 * T }])],
      },
    },
    {
      title: "Where did that list come from?",
      lines: ["The quick part was reading a ready-made list. But someone had to make it."],
      scene: { dim: ["fanout", "posts"], boards: [list([{ text: "p91 (Jo), p88, p85 …", tone: "info" }])] },
      choice: {
        prompt: "When should Lena's list be built?",
        options: [
          { text: "When she opens the app: ask all 400 accounts for their latest posts", outcome: "400 lookups, then a merge, every time anyone opens the app. Slow, and it happens billions of times a day." },
          { text: "Ahead of time: whenever someone posts, add it to each follower's list", outcome: "Opening the app is just one list read. The work moves to posting time, which happens far less often." },
          { text: "Once a night, for everyone", outcome: "Lena would see Jo's beach photo tomorrow." },
        ],
        best: 1,
        reveal: (
          <>
            <b>Fan-out on write</b>: do the work once when a post is made, so the far more frequent reads are cheap.
            Twitter described exactly this in a 2012 talk: each user&apos;s home timeline is a list kept in memory.
          </>
        ),
      },
    },
    {
      title: "Jo posts a photo",
      lines: [
        "Jo shares her beach photo. It's saved once in the posts store.",
        "Then fan-out workers look up Jo's 300 followers and push the new post's ID onto the front of each of their lists, Lena's included.",
      ],
      scene: {
        hops: [hop("fanout", "posts", "save p92 (Jo)", 0), hop("fanout", "lists", "push p92 × 300", T)],
        notes: [{ node: "fanout", text: "Jo: 300 followers", tone: "info", at: 0 }],
        boards: [list([{ text: "p91, p88, p85 …", tone: "muted", until: 2 * T }, { text: "p92 (Jo), p91, p88 …", tone: "ok", at: 2 * T }])],
      },
      callout: {
        name: "Fan-out on write",
        body: "One post becomes many small writes, one per follower. It's background work from a queue, so Jo's post is published instantly and followers' lists catch up within seconds.",
        topic: "news-feed",
      },
    },
    {
      title: "Now the pop star posts",
      lines: ["A pop star with 300 million followers shares a photo. Pushing it onto every follower's list would mean 300 million writes, for one post."],
      scene: {
        dim: ["lena", "feed"],
        hops: [hop("fanout", "posts", "save p95 (star)", 0), hop("fanout", "lists", "push p95 × 300,000,000?", T, "fail")],
        notes: [{ node: "fanout", text: "300M followers!", tone: "fail", at: T }],
      },
      choice: {
        prompt: "What should happen with the pop star's post?",
        options: [
          { text: "Fan it out anyway, it'll get there eventually", outcome: "Hours of work for one post; the last followers see it long after it's old news, and everyone else's posts queue behind it." },
          { text: "Don't fan out huge accounts; mix their posts in when someone opens the app", outcome: "One cheap extra lookup per feed open, for the handful of huge accounts someone follows." },
          { text: "Limit stars to one post a day", outcome: "Not a technical fix anyone will accept." },
        ],
        best: 1,
        reveal: (
          <>
            A <b>hybrid</b>: fan out on write for most accounts, and <b>merge on read</b> for the very few with huge
            followings. Twitter described moving toward this; it&apos;s now a standard answer to &quot;the celebrity
            problem&quot;. Instagram hasn&apos;t published its exact recipe.
          </>
        ),
      },
    },
    {
      title: "Merging at read time",
      lines: [
        "Lena opens the app again. Her list has Jo's post. The feed service also fetches the latest posts of the few huge accounts she follows, and merges them in.",
        "Two lookups instead of one: a small cost, paid only by people who follow stars.",
      ],
      scene: {
        dim: ["fanout"],
        hops: [hop("lena", "feed", "open feed", 0), hop("feed", "lists", "Lena's list", T), hop("lists", "feed", "[p92, p91…]", 2 * T, "response"), hop("feed", "posts", "latest from big accounts", T, "request", { lane: 14 }), hop("posts", "feed", "[p95]", 2 * T, "response"), hop("feed", "lena", "merged feed", 3 * T, "response")],
        boards: [list([{ text: "p92 (Jo), p91, p88 …", tone: "info" }]), shown([{ text: "p95 pop star", tone: "ok", at: 4 * T }, { text: "p92 Jo", tone: "ok", at: 4 * T }])],
      },
    },
    {
      title: "Best first, not newest first",
      lines: [
        "Since 2016, Instagram hasn't shown posts strictly newest first. It ranks them by how likely Lena is to care.",
        "Adam Mosseri, head of Instagram, described the steps: gather recent posts from the accounts you follow, then score each one using signals like how often you interact with that person.",
      ],
      scene: {
        dim: ["fanout", "lists"],
        hops: [hop("feed", "posts", "signals for 200 candidates", 0), hop("posts", "feed", "scores", T, "response"), hop("feed", "lena", "ranked feed", 2 * T, "response")],
        boards: [shown([{ text: "1. Jo (you comment a lot)", tone: "ok", at: 2.5 * T }, { text: "2. pop star", at: 2.5 * T }, { text: "3. a page you rarely open", tone: "muted", at: 2.5 * T }])],
      },
      callout: {
        name: "Candidates, then ranking",
        body: "First gather a few hundred candidate posts cheaply (the precomputed list plus merged accounts), then spend more effort scoring just those. Ranking everything would be far too slow.",
        topic: "news-feed",
      },
    },
    {
      title: "Lists don't grow forever",
      lines: [
        "Nobody scrolls back through ten thousand posts. Keeping each list short keeps memory affordable: Twitter capped home timelines at 800 entries.",
        "If someone does scroll past the end, the older posts are fetched the slow way. Rare, so that's fine.",
      ],
      scene: {
        dim: ["lena", "fanout"],
        boards: [list([{ text: "p92 … p11  (newest few hundred)", tone: "info" }, { text: "older → dropped from the list", tone: "muted" }])],
      },
      callout: {
        name: "A cache, not the truth",
        body: "Feed lists are derived data: the real posts and follows live in durable databases. If a list is lost, it can be rebuilt from them. That's what makes it safe to keep the lists in memory.",
        topic: "caching",
      },
    },
    {
      title: "The photos themselves",
      lines: [
        "The feed service only sends post details and image addresses. The photos themselves come from a content delivery network close to Lena, in the size her screen needs.",
        "That's why the feed appears first and the images pop in a moment later.",
      ],
      scene: { dim: ["fanout", "lists", "posts"], hops: [hop("feed", "lena", "post details + image URLs", 0, "response")], notes: [{ node: "lena", text: "images from CDN", tone: "info", at: T }] },
      callout: {
        name: "Bytes from a CDN",
        body: "Small, personal data (which posts, in what order) comes from the feed service. Big, shared data (the images) comes from caches near the user.",
        topic: "cdns",
      },
    },
    {
      title: "Why it matters at Instagram's size",
      lines: ["Every feed open has to feel instant, on a bus, on a weak connection, all day, around the world."],
      scene: { boards: [shown([{ text: "p95 pop star", tone: "ok" }, { text: "p92 Jo", tone: "ok" }])] },
      scale: {
        figure: "2 billion+",
        label: "monthly active accounts on Instagram, as Meta reported in October 2022",
        source: { label: "Meta Q3 2022 results (Meta newsroom)", url: "https://about.fb.com/ja/news/2022/10/2022_third_quarter_result" },
      },
    },
    {
      title: "The trade-off",
      lines: ["Lena saw Jo's photo and the pop star's post before her stop. Here's what that costs."],
      scene: { boards: [list([{ text: "p92 (Jo), p91, p88 …", tone: "info" }]), shown([{ text: "p95 pop star", tone: "ok" }, { text: "p92 Jo", tone: "ok" }])] },
      tradeoff: {
        gained: [
          "Opening the feed is one or two quick lookups",
          "Huge accounts don't flood the system",
          "The most relevant posts come first",
        ],
        cost: [
          "Each post becomes hundreds of writes (fan-out)",
          "Memory for a list per user",
          "Two code paths: fan-out for most, merge for stars",
          "A new post can take a few seconds to reach every feed",
        ],
        small:
          "In a small app, building the feed at read time with one indexed query is fine. Precompute lists only when reads get slow, and you'll only hit the celebrity problem when some users have huge followings.",
      },
    },
  ],
  check: [
    {
      id: "cs1",
      prompt: "In fan-out on write, when does most of the work happen?",
      options: ["When someone opens their feed", "When someone posts: the post ID is added to each follower's list", "Overnight", "When a follower likes a post"],
      answer: 1,
      explain: "Posting is rare compared with feed opens, so the work moves to posting time.",
    },
    {
      id: "cs2",
      prompt: "Why aren't posts from accounts with hundreds of millions of followers fanned out?",
      options: ["They post less often", "One post would mean hundreds of millions of writes", "Followers don't want them", "They're stored elsewhere"],
      answer: 1,
      explain: "Their posts are merged in at read time instead: the hybrid approach.",
    },
    {
      id: "cs3",
      prompt: "A user's feed list is lost. What happens?",
      options: ["Their feed is gone forever", "It's rebuilt from the posts and follows, which are the source of truth", "They must re-follow everyone", "The pop star reposts"],
      answer: 1,
      explain: "Feed lists are derived data, a cache, not the source of truth.",
    },
    {
      id: "cs4",
      prompt: "How does Instagram decide the order of posts in the feed?",
      options: ["Strictly newest first", "It gathers candidate posts and ranks them by how likely you are to care", "Alphabetically", "By follower count"],
      answer: 1,
      explain: "Since 2016 the feed is ranked, using signals like how often you interact with someone.",
    },
  ],
  sources: [
    { label: "Instagram: See the moments you care about first (2016)", url: "https://about.instagram.com/blog/announcements/see-posts-you-care-about-first-in-your-feed" },
    { label: "Instagram: Shedding more light on how Instagram works (Adam Mosseri, 2021)", url: "https://about.instagram.com/blog/announcements/shedding-more-light-on-how-instagram-works" },
    { label: "Meta Q3 2022 results (Meta newsroom)", url: "https://about.fb.com/ja/news/2022/10/2022_third_quarter_result" },
    { label: "InfoQ: Timelines at Scale (Raffi Krikorian, Twitter, QCon SF 2012)", url: "https://www.infoq.com/presentations/Twitter-Timeline-Scalability" },
    { label: "High Scalability: summary of Twitter's timelines talk (2013)", url: "https://highscalability.com/the-architecture-twitter-uses-to-deal-with-150m-active-users/" },
  ],
};
