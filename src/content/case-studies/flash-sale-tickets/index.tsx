import type { Board, CaseStudyContent, Hop } from "../types";

// The band and shop are fictional. The scale figure is from Ticketmaster's own statement (see `sources`).

const T = 800;
const hop = (from: string, to: string, label: string, at: number, kind: Hop["kind"] = "request", extra: Partial<Hop> = {}): Hop => ({ from, to, label, at, dur: T, kind, ...extra });

const line = (rows: Board["rows"]): Board => ({ id: "line", x: 20, y: 262, w: 250, title: "Waiting room", rows });
const seats = (rows: Board["rows"]): Board => ({ id: "seats", x: 560, y: 262, w: 250, title: "Seat B12", rows });

export const flashSaleTickets: CaseStudyContent = {
  hook: "At 9:59 Zoe has the ticket page open on her laptop and her phone. At 10:00, so do two million other fans of The Static Hearts. There are 50,000 seats.",
  nodes: [
    { id: "fans", x: 80, y: 150, icon: "🧑‍🤝‍🧑", label: "Fans", sub: "Zoe + 2 million" },
    { id: "room", x: 270, y: 150, icon: "⏳", label: "Waiting room", sub: "a fair line" },
    { id: "shop", x: 460, y: 150, icon: "🎫", label: "Ticket service", sub: "seat maps, checkout" },
    { id: "db", x: 650, y: 150, icon: "🗄️", label: "Seat inventory", sub: "one row per seat" },
    { id: "pay", x: 840, y: 150, icon: "💳", label: "Payments", sub: "external" },
  ],
  beats: [
    {
      title: "10:00:00",
      lines: [
        "Two million people press refresh in the same second. A normal day brings a few hundred visitors a minute.",
        "Without any protection, the ticket service and its database are swamped: pages time out, people refresh harder, and it gets worse.",
      ],
      scene: {
        dim: ["room", "pay"],
        hops: [hop("fans", "shop", "×2,000,000", 0, "fail"), hop("shop", "db", "×2,000,000", T, "fail")],
        notes: [
          { node: "shop", text: "overloaded", tone: "fail", at: T },
          { node: "fans", text: "refresh! refresh!", tone: "wait", at: 2 * T },
        ],
      },
    },
    {
      title: "Two million people, 50,000 seats",
      lines: ["Whatever happens, 1,950,000 people will leave without tickets. The question is whether the site falls over first."],
      scene: { dim: ["room", "pay"], notes: [{ node: "shop", text: "overloaded", tone: "fail" }] },
      choice: {
        prompt: "How should the shop handle the stampede?",
        options: [
          { text: "Add 100× more servers for the on-sale", outcome: "The web tier copes, but every server still hits the same seat inventory, and the seats can't be split up any faster." },
          { text: "Let everyone in and hope", outcome: "Timeouts, half-finished checkouts, angry fans, front-page news." },
          { text: "Put everyone in a line, and let people in at a pace the system can handle", outcome: "The site stays up. People wait, but the ones let in can actually buy." },
        ],
        best: 2,
        reveal: (
          <>
            A <b>virtual waiting room</b>. Fans get a place in line; the shop admits, say, 2,000 a minute (what checkout can
            really handle). Waiting is frustrating. A crashed site is worse.
          </>
        ),
      },
    },
    {
      title: "Joining the line",
      lines: [
        "Zoe's browser is sent to the waiting room, which is simple and cheap to run, so it can hold millions of people.",
        "She's given a token with her place: number 48,211. The page updates as the line moves.",
      ],
      scene: {
        dim: ["db", "pay"],
        hops: [hop("fans", "room", "Zoe arrives", 0), hop("room", "fans", "you're #48,211", T, "response"), hop("room", "shop", "next 2,000 →", 2 * T)],
        boards: [line([{ text: "Zoe: #48,211", tone: "info", at: T }, { text: "admitting 2,000 / min", at: 2 * T }, { text: "≈ 24 minutes to go", tone: "muted", at: 2 * T }])],
      },
      callout: {
        name: "Back pressure",
        body: "When work arrives faster than it can be done, make it wait in a cheap place instead of letting it pile up inside the expensive system. The line protects the database.",
        topic: "backpressure",
      },
    },
    {
      title: "The bots",
      lines: [
        "Some \"fans\" are scripts opening thousands of sessions to grab seats and resell them.",
        "So each token is tied to one account, and accounts and addresses are rate limited. Refreshing in 40 tabs doesn't buy 40 places.",
      ],
      scene: {
        dim: ["db", "pay"],
        hops: [hop("fans", "room", "bot ×5,000", 0, "fail"), hop("room", "fans", "429: slow down", T, "response")],
        notes: [{ node: "room", text: "1 place per account", tone: "info", at: T }],
        boards: [line([{ text: "bot sessions: limited", tone: "fail" }, { text: "Zoe: #48,211", tone: "info" }])],
      },
      callout: {
        name: "Rate limiting",
        body: "Cap how often one account or address can act. Real fans barely notice; scripts hammering the system get turned away.",
        topic: "rate-limiting",
      },
    },
    {
      title: "Zoe's turn, and Ali's",
      lines: ["Zoe's in. She clicks seat B12. In the same instant, Ali (also just let in) clicks B12 too."],
      scene: {
        dim: ["room", "pay"],
        hops: [hop("fans", "shop", "Zoe: B12", 0, "request", { lane: -12 }), hop("fans", "shop", "Ali: B12", 0, "request", { lane: 12 }), hop("shop", "db", "B12 ×2", T)],
        boards: [seats([{ text: "status: free", tone: "ok" }])],
      },
      choice: {
        prompt: "How should the ticket service claim B12?",
        options: [
          { text: "Check \"is B12 free?\", then mark it sold", outcome: "Both checks say free before either write lands. B12 is sold twice; two fans turn up for one seat." },
          { text: "One update: claim B12 only if it's still free", outcome: "The database runs the two claims one after the other. Zoe's changes the row; Ali's changes nothing, and he picks another seat." },
          { text: "Lock the whole venue while each fan checks out", outcome: "Correct, but one buyer at a time: 50,000 seats would take weeks." },
        ],
        best: 1,
        reveal: (
          <>
            An <b>atomic, conditional update</b>:{" "}
            <code>UPDATE seats SET status=&apos;held&apos; WHERE id=&apos;B12&apos; AND status=&apos;free&apos;</code>. If
            it changed one row, you have the seat. If it changed none, someone beat you to it.
          </>
        ),
      },
    },
    {
      title: "Held, not sold",
      lines: [
        "Zoe's claim wins. B12 isn't sold yet: it's held for her for 10 minutes while she pays.",
        "Ali's claim changed nothing, so the seat map tells him B12 is gone and shows what's left.",
      ],
      scene: {
        dim: ["room", "pay"],
        hops: [hop("db", "shop", "Zoe: 1 row ✓", 0, "response", { lane: -12 }), hop("db", "shop", "Ali: 0 rows", 0, "fail", { lane: 12 }), hop("shop", "fans", "Zoe: 10 min to pay · Ali: taken", T, "response")],
        boards: [seats([{ text: "status: held by Zoe", tone: "info", at: 0.5 * T }, { text: "until 10:34", tone: "muted", at: 0.5 * T }])],
      },
      callout: {
        name: "Atomic updates and transactions",
        body: "Check-and-claim must be one indivisible step, or two people can slip through the gap between them. Databases give you that with conditional updates and transactions.",
        topic: "transactions",
      },
    },
    {
      title: "Paying (exactly once)",
      lines: [
        "Zoe pays. The ticket service sends the charge with an idempotency key, so if the network hiccups and it retries, she's still charged once.",
        "When the payment succeeds, B12 changes from held to sold, but only if Zoe still holds it.",
      ],
      scene: {
        dim: ["room"],
        hops: [hop("fans", "shop", "Zoe pays", 0), hop("shop", "pay", "charge · key: hold-B12", T), hop("pay", "shop", "paid ✓", 2 * T, "response"), hop("shop", "db", "B12: held → sold", 3 * T)],
        boards: [seats([{ text: "status: held by Zoe", tone: "info", until: 4 * T }, { text: "status: SOLD to Zoe ✓", tone: "ok", at: 4 * T }])],
      },
      callout: {
        name: "Idempotent payments",
        body: "A retried payment with the same key returns the first result instead of charging again: the same trick as the Stripe case study.",
        topic: "retries-idempotency",
      },
    },
    {
      title: "The seat that came back",
      lines: [
        "Meanwhile, someone else held C7 and then closed their laptop. After 10 minutes their hold expires.",
        "A background job flips expired holds back to free, and C7 goes back on sale for the next person in line.",
      ],
      scene: {
        dim: ["room", "pay"],
        notes: [{ node: "db", text: "C7 hold expired → free", tone: "info", at: T }],
        boards: [seats([{ text: "C7: held (expired 10:41)", tone: "muted", until: T }, { text: "C7: free again", tone: "ok", at: T }])],
      },
    },
    {
      title: "Why it matters at this scale",
      lines: ["When Ticketmaster opened sales for Taylor Swift's Eras Tour in 2022, demand far beyond anything it had planned for hit at once."],
      scene: { boards: [seats([{ text: "status: SOLD to Zoe ✓", tone: "ok" }])] },
      scale: {
        figure: "3.5 billion",
        label: "total system requests on the first Eras Tour on-sale day, about 4× Ticketmaster's previous peak (over 2 million tickets were sold that day)",
        source: { label: "Ticketmaster: Taylor Swift | The Eras Tour onsale explained (2022)", url: "https://business.ticketmaster.com/press-release/taylor-swift-the-eras-tour-onsale-explained/" },
      },
    },
    {
      title: "The trade-off",
      lines: ["Zoe got B12. Ali got B14, two seats along. The site stayed up. Here's what that cost."],
      scene: { boards: [line([{ text: "line: empty, sold out", tone: "muted" }]), seats([{ text: "status: SOLD to Zoe ✓", tone: "ok" }])] },
      tradeoff: {
        gained: [
          "The site stays up during a huge spike",
          "No seat is ever sold twice",
          "Fair order, and bots slowed down",
          "Abandoned seats go back on sale",
        ],
        cost: [
          "Fans wait in a line, sometimes for a long time",
          "Seats are locked for minutes by people who may never pay",
          "Seat inventory must be strongly consistent, which limits how far it can be spread out",
          "A waiting room, rate limits and an expiry job to build and run",
        ],
        small:
          "Any limited stock (event seats, a product drop, appointment slots) needs the conditional update. The waiting room only matters when a spike is expected. A hosted waiting-room service or a simple rate limit often covers it.",
      },
    },
  ],
  check: [
    {
      id: "cs1",
      prompt: "Why doesn't adding 100× more web servers solve the on-sale?",
      options: ["Servers are too expensive", "They all still hit the same seat inventory, which becomes the bottleneck", "Fans don't like more servers", "Servers can't sell tickets"],
      answer: 1,
      explain: "The shared inventory can't be scaled the same way; a waiting room protects it.",
    },
    {
      id: "cs2",
      prompt: "Zoe and Ali click B12 at the same instant. With a conditional update, what happens?",
      options: ["Both get the seat", "Neither gets it", "One update changes the row; the other changes nothing", "The database crashes"],
      answer: 2,
      explain: "Claim-only-if-free runs as one step, one at a time.",
    },
    {
      id: "cs3",
      prompt: "Why is a seat held for 10 minutes instead of sold immediately?",
      options: ["To give the buyer time to pay without someone else taking it", "To slow down the site", "Because payments take 10 minutes", "To confuse bots"],
      answer: 0,
      explain: "A hold reserves the seat during checkout, and expires if they walk away.",
    },
    {
      id: "cs4",
      prompt: "What does the waiting room protect?",
      options: ["The payment provider's fees", "The ticket service and seat inventory, by letting people in at a pace they can handle", "Fans' passwords", "The band's reputation"],
      answer: 1,
      explain: "Back pressure: excess demand waits somewhere cheap instead of piling up inside.",
    },
  ],
  sources: [
    { label: "Ticketmaster: Taylor Swift | The Eras Tour onsale explained (2022)", url: "https://business.ticketmaster.com/press-release/taylor-swift-the-eras-tour-onsale-explained/" },
  ],
};
