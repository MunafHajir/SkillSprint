import type { Board, CaseStudyContent, Hop } from "../types";

// Facts checked 2026-12-24 against Stripe's own pages (see `sources`).

const T = 850; // one hop

const hop = (from: string, to: string, label: string, at: number, extra: Partial<Hop> = {}): Hop => ({
  from,
  to,
  label,
  at,
  dur: T,
  kind: from === "phone" || (from === "cafe" && to !== "phone") || (from === "api" && to === "bank") ? "request" : "response",
  ...extra,
});

const ledger = (rows: Board["rows"]): Board => ({ id: "ledger", x: 735, y: 290, w: 170, title: "Asha's account", rows });
const keys = (rows: Board["rows"]): Board => ({ id: "keys", x: 495, y: 290, w: 210, title: "Idempotency keys", rows });

const CHARGED = { text: "−₹250 Bean There", tone: "info" as const };

export const stripeIdempotency: CaseStudyContent = {
  hook: "Asha is running for her train. She orders a flat white in the Bean There app and taps Pay, just as the train enters a tunnel.",
  nodes: [
    { id: "phone", x: 90, y: 150, icon: "📱", label: "Asha's phone", sub: "Bean There app" },
    { id: "cafe", x: 330, y: 150, icon: "☕", label: "Café server", sub: "Bean There backend" },
    { id: "api", x: 580, y: 150, icon: "💳", label: "Payment API", sub: "Stripe", brand: true },
    { id: "bank", x: 815, y: 150, icon: "🏦", label: "Asha's bank" },
  ],
  beats: [
    {
      title: "Asha taps Pay",
      lines: [
        "Her phone asks the café's server. The café's server asks a payment API. The payment API asks her bank.",
        "Three hops there, three hops back. Usually it all takes under a second.",
      ],
      scene: {
        hops: [
          hop("phone", "cafe", "Pay ₹250", 0),
          hop("cafe", "api", "charge ₹250", T),
          hop("api", "bank", "debit ₹250", 2 * T),
          hop("bank", "api", "ok", 3 * T),
          hop("api", "cafe", "paid ✓", 4 * T),
          hop("cafe", "phone", "Enjoy ☕", 5 * T),
        ],
        notes: [{ node: "phone", text: "Paid ✓", tone: "ok", at: 6 * T }],
        boards: [ledger([{ ...CHARGED, at: 3 * T }])],
      },
    },
    {
      title: "The answer gets lost",
      lines: [
        "This time the network blips between the payment API and the café's server.",
        "The bank took the money. But the \"paid ✓\" never arrives. The café's server waits… and gives up: timeout.",
      ],
      scene: {
        hops: [
          hop("phone", "cafe", "Pay ₹250", 0),
          hop("cafe", "api", "charge ₹250", T),
          hop("api", "bank", "debit ₹250", 2 * T),
          hop("bank", "api", "ok", 3 * T),
          hop("api", "cafe", "paid ✓", 4 * T, { lost: true }),
        ],
        notes: [
          { node: "cafe", text: "waiting…", tone: "wait", at: 2 * T, until: 6 * T },
          { node: "cafe", text: "timeout!", tone: "fail", at: 6 * T },
          { node: "phone", text: "spinning…", tone: "wait", at: T },
        ],
        boards: [ledger([{ ...CHARGED, at: 3 * T }])],
      },
    },
    {
      title: "What now?",
      lines: ["The café's server has no answer. Asha is staring at a spinner. Her train is about to leave."],
      scene: {
        notes: [
          { node: "cafe", text: "timeout!", tone: "fail" },
          { node: "phone", text: "spinning…", tone: "wait" },
        ],
        boards: [ledger([CHARGED])],
      },
      choice: {
        prompt: "What should the café's server do?",
        options: [
          { text: "Tell Asha the payment failed", outcome: "But she was charged. She pays again at the counter: charged twice, and furious." },
          { text: "Send the charge again", outcome: "If the first charge worked (it did), this charges her a second time." },
          { text: "Keep waiting for an answer", outcome: "The answer is gone for good. Asha watches the spinner and misses her train." },
        ],
        reveal: (
          <>
            Trick question: <b>every option can go wrong.</b> A timeout only tells you that you didn&apos;t hear back. It
            doesn&apos;t tell you whether the work happened.
          </>
        ),
      },
    },
    {
      title: "Retrying the naive way",
      lines: [
        "Most code does the obvious thing and retries.",
        "The payment API has no idea this is the same payment. To it, this is a brand-new request to charge ₹250.",
      ],
      scene: {
        hops: [
          hop("cafe", "api", "charge ₹250", 0),
          hop("api", "bank", "debit ₹250", T),
          hop("bank", "api", "ok", 2 * T),
          hop("api", "cafe", "paid ✓", 3 * T),
          hop("cafe", "phone", "Enjoy ☕", 4 * T),
        ],
        notes: [{ node: "bank", text: "charged twice!", tone: "fail", at: 2 * T }],
        boards: [ledger([CHARGED, { text: "−₹250 Bean There  ⚠ again", tone: "fail", at: 2 * T }])],
      },
      callout: {
        name: "The uncertain outcome",
        body: "After a timeout, the request might have failed before doing anything, failed halfway, or succeeded with only the answer lost. From the outside, all three look the same.",
        topic: "retries-idempotency",
      },
    },
    {
      title: "Some requests are safe to repeat",
      lines: [
        "Asking for a balance twice is harmless: same answer, nothing changes.",
        "Setting a price to ₹250 twice is harmless too. But \"charge ₹250\" twice is not.",
      ],
      scene: {
        dim: ["phone"],
        hops: [
          hop("cafe", "api", "GET balance", 0),
          hop("api", "cafe", "₹1,200", T),
          hop("cafe", "api", "GET balance", 2 * T),
          hop("api", "cafe", "₹1,200", 3 * T),
        ],
        notes: [{ node: "api", text: "nothing changed", tone: "ok", at: 4 * T }],
        boards: [ledger([])],
      },
      callout: {
        name: "Idempotent",
        body: "An operation is idempotent if doing it twice has the same effect as doing it once. Reads, \"set to\" updates and deletes can be made idempotent naturally. \"Create a charge\" isn't, unless we give it help.",
        topic: "retries-idempotency",
      },
    },
    {
      title: "Give the payment a name",
      lines: [
        "The fix Stripe popularised: before the first attempt, the café's server makes up a unique ID for this one payment, called an idempotency key, and sends it with every attempt.",
        "The payment API writes the key down, then charges, then saves the result next to the key.",
      ],
      scene: {
        hops: [
          hop("cafe", "api", "charge ₹250 · key A1", 0),
          hop("api", "bank", "debit ₹250", 1.4 * T),
          hop("bank", "api", "ok", 2.4 * T),
          hop("api", "cafe", "paid ✓", 3.8 * T, { lost: true }),
        ],
        notes: [
          { node: "cafe", text: "new key: A1", tone: "info", until: T },
          { node: "cafe", text: "timeout!", tone: "fail", at: 5.5 * T },
        ],
        boards: [
          keys([
            { text: "A1 → in progress…", tone: "muted", at: T, until: 3.4 * T },
            { text: "A1 → paid ✓ (saved)", tone: "ok", at: 3.4 * T },
          ]),
          ledger([{ ...CHARGED, at: 2.4 * T }]),
        ],
      },
    },
    {
      title: "The retry, done right",
      lines: [
        "The retry carries the same key, A1. The payment API looks it up, finds the saved answer, and returns it without calling the bank.",
        "Asha is charged once. The café's server can now retry as often as it likes.",
      ],
      scene: {
        hops: [
          hop("cafe", "api", "charge ₹250 · key A1", 0),
          hop("api", "cafe", "paid ✓ (saved answer)", 1.6 * T),
          hop("cafe", "phone", "Enjoy ☕", 2.6 * T),
        ],
        notes: [
          { node: "bank", text: "not asked again", tone: "ok", at: 1.3 * T },
          { node: "phone", text: "Paid ✓", tone: "ok", at: 3.6 * T },
        ],
        boards: [
          keys([{ text: "A1 → paid ✓ (found it!)", tone: "ok", at: T }]),
          ledger([CHARGED]),
        ],
      },
      callout: {
        name: "Idempotency key",
        body: (
          <>
            A unique ID the client sends so the server can recognise repeats: same key, same request, same answer. Stripe
            takes it in an <code>Idempotency-Key</code> header, and replays the saved status and body, even a saved error.
          </>
        ),
        topic: "retries-idempotency",
      },
    },
    {
      title: "Two retries at the same moment",
      lines: ["A jittery network and an eager client: two copies of the A1 request arrive almost together."],
      scene: {
        hops: [
          hop("cafe", "api", "key A1", 0, { lane: -16 }),
          hop("cafe", "api", "key A1", 120, { lane: 16 }),
        ],
        notes: [{ node: "api", text: "two at once?", tone: "wait", at: T }],
        boards: [keys([{ text: "A1 → in progress…", tone: "muted", at: T }])],
      },
      choice: {
        prompt: "What should the payment API do with the second copy?",
        options: [
          { text: "Process both, they're the same", outcome: "Both reach the bank before either result is saved: double charge again." },
          { text: "Let the first one run; turn the second away for now", outcome: "Only one can ever touch the bank. The second retries a moment later and gets the saved answer." },
          { text: "Reject both to be safe", outcome: "Safe, but Asha still has no coffee and no answer." },
        ],
        best: 1,
        reveal: (
          <>
            The key works like a <b>lock</b> while the first request runs. Stripe answers the second with{" "}
            <b>409 Conflict</b>, and the client waits and retries with the same key.
          </>
        ),
      },
    },
    {
      title: "Same key, different payment",
      lines: ["A buggy client reuses key A1, but this time for ₹900."],
      scene: {
        hops: [hop("cafe", "api", "charge ₹900 · key A1", 0)],
        notes: [{ node: "api", text: "A1 was ₹250…", tone: "wait", at: T }],
        boards: [keys([{ text: "A1 → ₹250, paid ✓", tone: "ok" }]), ledger([CHARGED])],
      },
      choice: {
        prompt: "What should the payment API do?",
        options: [
          { text: "Charge ₹900", outcome: "The key was meant to stop surprise charges. This is a surprise charge." },
          { text: "Return the saved ₹250 answer", outcome: "The client thinks it charged ₹900. Now its records are wrong." },
          { text: "Reply with an error", outcome: "The bug is caught right away, and nobody's money moves." },
        ],
        best: 2,
        reveal: (
          <>
            Stripe compares the new request with the original one and <b>returns an error if they differ</b>. Same key with
            different details is a bug, not a retry.
          </>
        ),
      },
    },
    {
      title: "Retry politely",
      lines: [
        "When the payment API has a bad minute, thousands of café servers time out at once. If they all retry instantly, they knock it over again.",
        "So clients wait a little, then twice as long, then four times as long, plus a random wobble.",
      ],
      scene: {
        dim: ["phone", "bank"],
        hops: [
          hop("cafe", "api", "retry 1", 0, { kind: "fail" }),
          hop("cafe", "api", "retry 2", 1.2 * T, { kind: "fail" }),
          hop("cafe", "api", "retry 3", 3.4 * T),
        ],
        notes: [
          { node: "cafe", text: "wait 1s", tone: "info", at: 0.9 * T, until: 1.2 * T },
          { node: "cafe", text: "wait 2s + wobble", tone: "info", at: 2.1 * T, until: 3.4 * T },
          { node: "api", text: "recovered ✓", tone: "ok", at: 4.4 * T },
        ],
      },
      callout: {
        name: "Exponential backoff with jitter",
        body: "Each retry waits longer than the last, plus some randomness. Clients spread out instead of retrying in lockstep, which gives a struggling server room to recover. Stripe's engineering blog recommends exactly this.",
        topic: "retries-idempotency",
      },
    },
    {
      title: "Keys don't live forever",
      lines: [
        "Storing every key forever would be expensive. Stripe keeps them for at least 24 hours, then may remove them.",
        "A retry within a day is safe. A \"retry\" next week is treated as a brand-new payment.",
      ],
      scene: {
        dim: ["phone"],
        boards: [
          keys([
            { text: "A1 → paid ✓ (Monday)", tone: "ok", until: 2 * T },
            { text: "A1 → removed after 24h+", tone: "muted", at: 2 * T },
          ]),
        ],
        notes: [{ node: "api", text: "cleaning up old keys", tone: "info", at: T }],
      },
    },
    {
      title: "Why it matters at Stripe's size",
      lines: [
        "At this size, a one-in-a-million network glitch isn't rare. It's routine.",
        "Without idempotency keys, every one of those glitches could become a double charge.",
      ],
      scene: { boards: [ledger([CHARGED])] },
      scale: {
        figure: "$1.4 trillion",
        label: "total payment volume processed for businesses on Stripe in 2024",
        source: { label: "Stripe 2024 annual letter", url: "https://stripe.com/annual-updates/2024" },
      },
    },
    {
      title: "The trade-off",
      lines: ["Asha got her flat white, and was charged once. Here's what that safety costs."],
      scene: { boards: [keys([{ text: "A1 → paid ✓", tone: "ok" }]), ledger([CHARGED])] },
      tradeoff: {
        gained: [
          "Clients can retry any time with one simple rule: same payment, same key",
          "No double charges, even when answers get lost",
          "Client bugs (same key, different payment) get caught, not guessed",
        ],
        cost: [
          "Every write needs a key lookup and a saved result",
          "Storage for every key, plus a cleanup job",
          "A lock so two copies of one request can't race",
          "The client must keep its key: make a new one after a crash and the protection is gone",
        ],
        small:
          "Even in a small app, use keys for anything that moves money, sends a message, or creates something a user would notice twice. Plain reads don't need one.",
      },
    },
  ],
  check: [
    {
      id: "cs1",
      prompt: "The café's server times out waiting for the payment API. What does it know about the charge?",
      options: ["It failed", "It succeeded", "It may or may not have happened", "The bank will cancel it"],
      answer: 2,
      explain: "A timeout only means no answer arrived. The work may have failed, half-happened or fully succeeded.",
    },
    {
      id: "cs2",
      prompt: "A retry arrives with a key whose payment already completed. What happens?",
      options: ["The charge runs again", "The saved answer is returned and the bank isn't called", "The key is deleted", "The money is refunded"],
      answer: 1,
      explain: "The key is found, so the API replays the saved result instead of charging again.",
    },
    {
      id: "cs3",
      prompt: "Which request is NOT naturally idempotent?",
      options: ["GET /balance", "PUT /price = 250", "DELETE /orders/12", "POST /charges"],
      answer: 3,
      explain: "Creating a charge twice creates two charges. That's the request that needs an idempotency key.",
    },
    {
      id: "cs4",
      prompt: "Why add random jitter to retry delays?",
      options: ["To make retries faster", "So thousands of clients don't retry at the same instant", "To make keys expire", "To hide the retries from the bank"],
      answer: 1,
      explain: "Randomness spreads retries out, so a recovering server isn't hit by everyone at once.",
    },
  ],
  sources: [
    { label: "Stripe blog: Designing robust and predictable APIs with idempotency (Brandur Leach, 2017)", url: "https://stripe.com/blog/idempotency" },
    { label: "Stripe API docs: Idempotent requests", url: "https://docs.stripe.com/api/idempotent_requests" },
    { label: "Stripe docs: Low-level error handling (409 Conflict)", url: "https://docs.stripe.com/error-low-level" },
    { label: "Stripe 2024 annual letter", url: "https://stripe.com/annual-updates/2024" },
  ],
};
