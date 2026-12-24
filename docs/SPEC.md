# SkillSprint — v1 Spec

A visual, playful way for **working developers** to learn tech. Each topic is learned through
up to three parts — **Understand**, **Visualize**, **Practice** — and the app tracks how much each one grows.

> Naming: learners see **parts** called Understand / Visualize / Practice (letters U / V / P). In code and in this
> spec they are still **layers** `knowledge` / `concept` / `skill` (K / C / S), so stored progress never changes.

Status: personal project; may later be embedded in our LMS.

---

## 1. Audience & platform

- **Audience:** working developers filling gaps (e.g. a frontend dev learning system design).
- **Platform:** responsive web app. Understand and Visualize must work on a phone; Practice labs assume a laptop.

## 2. Categories

System Design · DevOps · AI · Frontend · Backend · Git · Database.

- **v1 ships System Design only.** Other categories are **hidden everywhere** (no "Coming soon" cards, no menu
  entries). They stay in the code, switched off (`available: false`), so they can return later.

## 3. Learning model

### Layers

| Layer | What it is | Check |
|---|---|---|
| **Understand** (K) | A written explanation. | Short multiple-choice quiz. |
| **Visualize** (C) | A guided **animated story** (step / play through a scenario) with **adjustable settings** at the end (e.g. number of clients, processing time, server on/off). | "Predict what happens" questions about the scene. |
| **Practice** (S) | Something the learner does themselves: a **local hands-on lab** that actually runs. **Node only, no Docker**: small `node` scripts, built-in tools (curl, nslookup) and Node's built-in SQLite. Written for **Windows first**, with macOS/Linux lines. | Questions about **what they observed** in the lab — hard to answer without doing it. |

Rules:

- A topic has **1–3 layers**. Each category roadmap must contain all three layer types several times.
- Every layer has a **manual "Mark complete"** button and a **check**. They are independent:
  the button drives *progress*, the check drives *growth*.
- Checks can be **retaken without limit**; the **best score** counts.
- **All topics are open**; the roadmap highlights a **"Recommended next"** topic (first unfinished topic in roadmap order).

## 4. System Design roadmap (40 topics, 7 stages)

Decided 2026-12-24 after researching roadmap.sh and fanout.sh. Full rationale, a scene idea and a lab idea per topic:
[`docs/ROADMAP-RESEARCH.md`](ROADMAP-RESEARCH.md). Source of truth for order and parts: `src/content/system-design/roadmap.ts`.
Slugs are stored in progress and are never renamed.

`U` Understand · `V` Visualize · `P` Practice

1. **Foundations** (built): What is a server? · What is a network? · How a request travels · DNS · HTTP & HTTPS
2. **Scaling the web tier**: Latency & throughput · Scaling up vs out · Load balancing · Caching · CDNs (all built) ·
   Stateless servers & sessions · Reverse proxies & API gateways
3. **Data**: SQL vs NoSQL · Indexes · Transactions & isolation · Replication · Sharding · Consistent hashing ·
   CAP & consistency models · Unique IDs at scale · Object storage & big files
4. **Services talking to services**: API styles (REST, gRPC, GraphQL) · Monolith vs microservices ·
   Timeouts, retries & idempotency · Message queues · Pub/sub & event-driven design · Realtime (polling, SSE, WebSockets)
5. **Reliability**: Availability, SLOs & the nines · Redundancy & failover · Rate limiting · Circuit breakers & bulkheads ·
   Back pressure & load shedding · Observability (logs, metrics, traces)
6. **The design method**: Requirements & trade-offs · Back-of-the-envelope estimation
7. **Design problems** (V + P; the learner designs or builds it): URL shortener · News feed · Chat app · Ticket booking ·
   Video upload & streaming

- **Running example:** scenes follow one fictional app, **"Snip"**, as it grows from a laptop to millions of users.
  Built topics adopt it gradually.
- **Advanced track** (storage engines, consensus, search, geo, sketches, cloud-pattern catalogue): parked for later.

## 4b. Case studies (separate track)

The **story** of how a real product solves **one particular thing**. Format inspired by growth.design case studies,
built our own way (details in `docs/ROADMAP-RESEARCH.md` §3b).

- **Own menu entry and page**: Dashboard · Learn · Case Studies. Each case study lists the roadmap topics it uses as a
  suggestion, not a lock, and shows as "Recommended" on the roadmap once those topics are done.
- **Format:** title = company + the one thing ("Stripe: how a payment never charges twice"), about 6 min.
  A fictional user does one everyday thing, then **8–14 click-through beats**, each an animated architecture scene with
  1–3 narrator lines. Concept callouts link to roadmap topics. "What would you do?" choices come before key reveals,
  then a scale moment with publicly reported numbers only, and a trade-off card at the end.
- **Counts like a Visualize part:** check, Mark complete, 20 XP, feeds Visualize growth.
  Stored as category `case-studies` (hidden from the category list), one `concept` layer per case study.
- **Honesty rule:** labelled "based on public engineering talks and blogs, simplified", with sources listed and no logos.
  Nothing is presented as internal or official.
- **v1 set (6):** Stripe (payment never charged twice), WhatsApp (message to an offline phone), YouTube (upload to playable
  everywhere), Uber (nearby driver in seconds), Instagram (feed loads instantly), flash-sale ticketing (surviving the
  on-sale). Later: Netflix, Google Docs, Discord, Amazon cart.

## 5. Motivation & dashboard

### Progress vs Growth (shown separately)

- **Progress** = completed layers ÷ total layers (per category and overall).
- **Growth** = one score per layer type, K / C / S, 0–100:
  `sum of best check scores for layers of that type ÷ number of layers of that type in the roadmap`.
  Clicking "complete" without passing checks gives progress but little growth.
- Dashboard shows growth as a **3-axis (K/C/S) chart** plus **growth over time**.

### Streak

- A **learning day** = a calendar day (learner's local timezone) on which at least one layer was **completed**.
- **Streak** = consecutive learning days, ending today or yesterday. No streak freezes in v1.

### XP & levels

- Completing a layer: **K = 10, C = 20, S = 40** XP.
- Check bonus: up to **+50%** of the layer's base XP, scaled by the best check score.
- XP per layer is capped (max 1.5 × base); repeating things never earns extra XP.
- Levels come from total XP on a gently steepening curve.

### Badges (v1)

| Badge | Earned when |
|---|---|
| First Step | first layer completed |
| Stage Clear ×7 | every layer in a stage completed (one badge per stage) |
| Hands Dirty | first Practice part completed |
| Visual Thinker | 10 Visualize parts completed |
| On Fire | 7-day streak |
| Unstoppable | 30-day streak |
| Perfectionist | 100% on 5 checks |
| Architect | all 5 design problems completed |
| Story Collector | 5 case studies completed |

### Screens

- **The dashboard is the start page** (`/`). There is no marketing home page; `/dashboard` redirects to `/`.
- A first-time learner sees a **welcome card** on the dashboard (what SkillSprint is, the 3 parts, "Start: What is a
  server?") until they complete their first part.
- Menu: **Dashboard · Learn** (left sidebar on desktop, bottom tab bar on phones). Learn = the System Design roadmap.
- Topic page: the parts as a numbered path (sidebar), content in the middle, a right panel with the explanation,
  controls, check and "Mark complete". First visit starts a short walkthrough, replayable via "How this works".

## 6. Technical decisions

- **Stack:** Next.js (App Router) + TypeScript + Tailwind CSS, **Motion** (Framer Motion) for animated SVG scenes,
  **MDX** (with `remark-gfm` for tables) for written content. Static export. **Not deployed yet**; hosting is undecided.
  - Next.js 15.5. The machine now runs Node 26, so Next.js 16 is possible; the upgrade waits until all content is done.
- **Visualizations are code:** each Concept layer is a React/SVG scene built from reusable pieces
  (client, server, packet, …) so new topics get cheaper over time.
- **No backend in v1.** All progress lives in the browser (`localStorage`) behind a single storage interface,
  so it can later be swapped for a server or the LMS.
  - Only raw facts are stored (layer completions, check attempts); XP, levels, streaks, growth and badges are **derived**.
  - **Export / Import progress** as a JSON file from the dashboard (backup + future migration format).
- **LMS readiness:** every topic has its own URL and an embed version without site chrome
  (`/embed/<category>/<topic>`). Content stays in portable files (MDX + typed data). No SCORM/LTI yet.
- **Look:** **light mode**, playful but clean — friendly illustrated pieces (servers as little characters,
  requests as moving packets) and one accent colour per part: Understand = blue `#2f6fea`, Visualize = magenta `#c2389a`, Practice = amber `#c77700`; green `#1f9d63` means done (validated as a colour-blind-safe categorical palette).

## 7. Out of scope for v1

Accounts / sign-in, backend & cross-device sync, payments, admin/CMS, SCORM/LTI, streak freezes,
categories other than System Design.

## 8. Build plan (updated 2026-12-24)

1. ✅ App changes: dashboard as start page, Dashboard · Learn menu, other categories hidden, welcome card, table fix.
2. ✅ Stage 1 and the first 5 topics of Stage 2 are built.
3. **Next: case-study prototype**: the Case Studies page plus **Stripe: how a payment never charges twice**, so the
   story format can be reviewed and adjusted before more are made.
4. Then roadmap content in stage order: finish Stage 2 (stateless sessions, reverse proxies), then Stages 3 → 7.
   One commit per topic. Each case study is added once the roadmap topics it uses exist.
5. After each stage: screenshots and a **review pause** before the next stage.
6. Later: Next.js 16 upgrade (after content). Hosting / deploy: not planned yet. The owner pushes to git.
