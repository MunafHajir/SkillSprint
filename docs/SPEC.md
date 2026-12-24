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

## 4. System Design roadmap (18 topics)

`K` Knowledge · `C` Concept · `S` Skill

**Stage 1 — Foundations** *(built first)*
1. What is a server? — K C S (run a tiny server locally)
2. What is a network? IPs, ports, packets — K C
3. How a request travels client → server — K C S (trace it with `curl -v`)
4. DNS: from a name to an IP — K C S (`dig` / `nslookup`)
5. HTTP & HTTPS (what TLS adds) — K C S

**Stage 2 — Scaling**
6. Latency & throughput — K C
7. Scaling up vs out — K C
8. Load balancing — K C S (nginx + 3 app servers)
9. Caching — K C S (Redis)
10. CDNs — K C

**Stage 3 — Data**
11. Databases: SQL vs NoSQL — K C
12. Indexes — K C S
13. Replication — K C
14. Sharding — K C
15. CAP theorem — K C

**Stage 4 — Reliability & async**
16. Message queues — K C S (queue lab)
17. Rate limiting — K C S
18. Capstone: build a URL shortener — S (build lab: write it in Node, stress it, then improve it with a cache, an index and a rate limit)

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
| Stage Clear ×4 | every layer in a stage completed (one badge per stage) |
| Hands Dirty | first Practice part completed |
| Visual Thinker | 10 Visualize parts completed |
| On Fire | 7-day streak |
| Unstoppable | 30-day streak |
| Perfectionist | 100% on 5 checks |
| Architect | capstone completed |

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

## 8. Build plan (agreed 2026-12-24)

1. App changes first: dashboard as start page, Dashboard · Learn menu, other categories hidden, welcome card, table fix.
2. Then content in roadmap order: Stage 2 (6–10), Stage 3 (11–15), Stage 4 (16–18). One commit per topic.
3. After each stage: screenshots and a **review pause** before the next stage.
4. Later: Next.js 16 upgrade (after content). Hosting / deploy: not planned yet. The owner pushes to git.
