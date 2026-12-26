import type { Board, CaseStudyContent, Hop } from "../types";

// Facts checked against Uber's own pages (see `sources`). Where Uber hasn't published a detail,
// the story says "ride apps" rather than claiming it for Uber.

const T = 800;
const hop = (from: string, to: string, label: string, at: number, kind: Hop["kind"] = "request", extra: Partial<Hop> = {}): Hop => ({ from, to, label, at, dur: T, kind, ...extra });

const cells = (rows: Board["rows"]): Board => ({ id: "cells", x: 400, y: 18, w: 330, title: "Drivers by map cell", rows });
const nearby = (rows: Board["rows"]): Board => ({ id: "nearby", x: 20, y: 262, w: 240, title: "Candidates for Sam", rows });

export const uberNearbyDrivers: CaseStudyContent = {
  hook: "Sam's flight lands at 11 p.m. He walks out to the kerb, opens the app, taps Request, and seconds later reads: \"Driver 3 min away.\"",
  nodes: [
    { id: "rider", x: 90, y: 150, icon: "🧍", label: "Sam's phone", sub: "airport kerb" },
    { id: "dispatch", x: 330, y: 150, icon: "🧭", label: "Dispatch", sub: "matches riders", brand: true },
    { id: "index", x: 580, y: 290, icon: "🗺️", label: "Location index", sub: "in memory" },
    { id: "drivers", x: 815, y: 150, icon: "🚗", label: "Drivers' phones", sub: "thousands nearby" },
  ],
  links: [
    ["rider", "dispatch"],
    ["dispatch", "index"],
    ["dispatch", "drivers"],
    ["drivers", "index"],
  ],
  beats: [
    {
      title: "Drivers keep checking in",
      lines: [
        "Every driver's phone that's online sends its position every few seconds: \"I'm here, I'm free.\"",
        "Across a big city at night that's thousands of updates a second, and every position goes stale almost immediately.",
      ],
      scene: {
        dim: ["rider", "dispatch"],
        hops: [hop("drivers", "index", "driver 7 @ lat,lng", 0), hop("drivers", "index", "driver 12 @ lat,lng", 0.6 * T, "request", { lane: 14 }), hop("drivers", "index", "driver 7 moved", 2 * T)],
        notes: [{ node: "index", text: "update, update, update", tone: "info", at: T }],
      },
    },
    {
      title: "Where are the nearby ones?",
      lines: ["Sam taps Request. Somewhere in the system are the live positions of every online driver in the region. Dispatch needs the closest few, now."],
      scene: {
        dim: ["drivers"],
        hops: [hop("rider", "dispatch", "ride from Terminal 2", 0), hop("dispatch", "index", "who's near Sam?", T)],
        notes: [{ node: "index", text: "searching…", tone: "wait", at: 2 * T }],
      },
      choice: {
        prompt: "How should the location index find drivers near Sam?",
        options: [
          { text: "Work out the distance from Sam to every driver, then sort", outcome: "Fine for 50 drivers. For tens of thousands, on every request, it's far too slow." },
          { text: "Divide the map into cells, and file each driver under their cell", outcome: "Look up Sam's cell and the cells around it: a handful of lookups, however big the city." },
          { text: "Ask every driver's phone whether it's near the airport", outcome: "A flood of messages to thousands of phones for one ride." },
        ],
        best: 1,
        reveal: (
          <>
            Turn &quot;near&quot; into an <b>index lookup</b>. Each position is converted to a cell ID, and the index maps
            cell ID → drivers in it. Finding nearby drivers means reading a few cells, not scanning a city.
          </>
        ),
      },
    },
    {
      title: "Hexagons",
      lines: [
        "Uber built (and open-sourced) a grid called H3 for exactly this. It covers the whole Earth in hexagons, at many sizes.",
        "Why hexagons? Every neighbour of a hexagon is the same distance away, so \"my cell plus the ring around it\" is a fair circle.",
      ],
      scene: {
        dim: ["rider", "drivers"],
        boards: [cells([{ text: "cell 8a2a…3f → drivers 7, 12", tone: "ok", at: 0.5 * T }, { text: "cell 8a2a…47 → driver 31", at: T }, { text: "cell 8a2a…5b → (none)", tone: "muted", at: 1.5 * T }])],
      },
      callout: {
        name: "A geospatial index",
        body: "Just as a database index finds rows by a value without scanning the table, a geospatial index finds things by place. Here the \"value\" is the hexagon a position falls in.",
        topic: "indexes",
      },
    },
    {
      title: "Sam's cell, and the ring around it",
      lines: [
        "Dispatch reads Sam's hexagon and the six around it. Out come 9 free drivers.",
        "Straight-line distance isn't travel time, though: a driver across the motorway may be 15 minutes away. So candidates are ranked by estimated pickup time.",
      ],
      scene: {
        dim: ["drivers"],
        hops: [hop("dispatch", "index", "cells around Sam", 0), hop("index", "dispatch", "9 drivers", T, "response")],
        boards: [
          cells([{ text: "Sam's cell + 6 neighbours", tone: "info" }]),
          nearby([{ text: "driver 12 · 3 min", tone: "ok", at: 2 * T }, { text: "driver 7 · 4 min", at: 2 * T }, { text: "driver 31 · 9 min (motorway)", tone: "muted", at: 2 * T }]),
        ],
      },
    },
    {
      title: "Keep it in memory",
      lines: [
        "A position from 30 seconds ago is useless. So driver locations live in memory, are overwritten on every update, and simply expire if a driver goes quiet.",
        "There's no point writing each one carefully to disk: in a few seconds there'll be a newer one.",
      ],
      scene: {
        dim: ["rider", "dispatch"],
        hops: [hop("drivers", "index", "driver 12 @ new spot", 0)],
        boards: [cells([{ text: "driver 12 → cell …3f (2 s ago)", tone: "ok" }, { text: "driver 40 → silent 60 s → removed", tone: "muted", at: T }])],
      },
      callout: {
        name: "Fast, disposable data",
        body: "Like a cache, the location index trades durability for speed: data lives in memory with an expiry. If a machine restarts, drivers refill it within seconds by checking in again.",
        topic: "caching",
      },
    },
    {
      title: "Too big for one machine",
      lines: [
        "One machine can't take every update and every search for a whole country. So the work is split by area: each machine owns some cells.",
        "Uber open-sourced Ringpop, a library first used in its geospatial service for tracking drivers. It spreads ownership across machines with consistent hashing, so machines can join or leave without reshuffling everything.",
      ],
      scene: {
        dim: ["rider"],
        notes: [{ node: "index", text: "split by cell", tone: "info" }],
        boards: [cells([{ text: "cells A–F → machine 1" }, { text: "cells G–M → machine 2" }, { text: "cells N–Z → machine 3" }])],
      },
      callout: {
        name: "Sharding by location",
        body: "Updates and searches for one area go to the machine that owns it. Nearby things stay together, so a search touches one machine or a few.",
        topic: "consistent-hashing",
      },
    },
    {
      title: "Who gets the ride?",
      lines: ["Driver 12 is the best match, 3 minutes away. Driver 7 is a close second."],
      scene: {
        dim: ["index"],
        boards: [nearby([{ text: "driver 12 · 3 min", tone: "ok" }, { text: "driver 7 · 4 min" }])],
      },
      choice: {
        prompt: "How should dispatch offer the ride?",
        options: [
          { text: "Send it to all 9 drivers; first to accept wins", outcome: "Several accept at once. Eight of them get \"sorry, taken\" and stop trusting the offers." },
          { text: "Offer it to the best driver, with a short time limit, then the next", outcome: "One driver at a time decides. If they ignore it, the next-best gets it a few seconds later." },
          { text: "Assign driver 12 without asking", outcome: "Driver 12 is about to end their shift. Sam waits for a car that isn't coming." },
        ],
        best: 1,
        reveal: (
          <>
            Ride apps typically <b>offer one driver at a time</b> with a countdown. Behind the scenes, assigning the ride
            must be atomic, so a driver can never be given two rides at once.
          </>
        ),
      },
    },
    {
      title: "\"Driver 3 min away\"",
      lines: [
        "Driver 12 taps Accept. Dispatch locks the match and tells Sam.",
        "From now on, driver 12's position updates are also pushed to Sam's phone, so he can watch the car crawl along the map.",
      ],
      scene: {
        hops: [hop("dispatch", "drivers", "offer: Sam, T2", 0), hop("drivers", "dispatch", "accept", T, "response"), hop("dispatch", "rider", "Driver 3 min away", 2 * T, "response"), hop("drivers", "index", "on the way", 2.5 * T, "request", { lane: 14 })],
        notes: [{ node: "rider", text: "🚗 3 min", tone: "ok", at: 3 * T }],
        boards: [nearby([{ text: "driver 12 → matched ✓", tone: "ok", at: 2 * T }])],
      },
      callout: {
        name: "Live updates to the rider",
        body: "Sam's app keeps a connection open, and the server pushes each new position as it arrives, instead of the app asking over and over.",
        topic: "realtime",
      },
    },
    {
      title: "Why it matters at Uber's size",
      lines: ["Every trip starts with this search: positions streaming in, a few cells read, a ranked handful offered one by one."],
      scene: { boards: [nearby([{ text: "driver 12 → matched ✓", tone: "ok" }])] },
      scale: {
        figure: "11.3 billion",
        label: "trips on Uber in 2024: over 30 million a day on average",
        source: { label: "Uber Q4 2024 results", url: "https://investor.uber.com/news-events/news/press-release-details/2025/Uber-Announces-Results-for-Fourth-Quarter-and-Full-Year-2024/default.aspx" },
      },
    },
    {
      title: "The trade-off",
      lines: ["Sam's car pulled up 3 minutes later. Here's what made those few seconds possible."],
      scene: { boards: [nearby([{ text: "driver 12 → matched ✓", tone: "ok" }])] },
      tradeoff: {
        gained: [
          "Nearby search is a few cell lookups, however big the city",
          "Fresh positions, served from memory",
          "Work spread across machines by area",
        ],
        cost: [
          "Constant location traffic from every online driver's phone",
          "Positions can be seconds stale, so ranking must tolerate it",
          "Data in memory can vanish on a restart (it refills quickly)",
          "Busy areas (an airport at 11 p.m.) can overload the machine that owns them",
        ],
        small:
          "In your own app, \"find things near me\" doesn't need a custom system: PostGIS, Redis GEO commands or the H3 library give you the same cell-based lookup. Just don't compute distances to every row.",
      },
    },
  ],
  check: [
    {
      id: "cs1",
      prompt: "Why not compute the distance from Sam to every driver?",
      options: ["Distances are hard to compute", "With tens of thousands of drivers, doing it on every request is far too slow", "Drivers' locations are secret", "Sam's location is unknown"],
      answer: 1,
      explain: "A geospatial index turns 'near' into a few lookups instead of a scan.",
    },
    {
      id: "cs2",
      prompt: "What is H3?",
      options: ["Uber's payment system", "A grid of hexagons covering the Earth, used as a location index", "A routing algorithm", "A database"],
      answer: 1,
      explain: "Uber open-sourced H3 in 2018; positions map to hexagon IDs at many sizes.",
    },
    {
      id: "cs3",
      prompt: "Why do driver locations live in memory with an expiry?",
      options: ["Memory is cheaper than disk", "They go stale in seconds, so speed matters more than keeping them", "To protect privacy", "Disks can't store numbers"],
      answer: 1,
      explain: "Fast, disposable data: a newer position arrives in seconds anyway.",
    },
    {
      id: "cs4",
      prompt: "Why offer the ride to one driver at a time?",
      options: ["It's cheaper", "So several drivers don't accept the same ride at once", "Drivers prefer it", "Phones can't receive many offers"],
      answer: 1,
      explain: "Offers go out one by one, and assignment is atomic, so each ride has exactly one driver.",
    },
  ],
  sources: [
    { label: "Uber Engineering: H3, Uber's hexagonal hierarchical spatial index (2018)", url: "https://www.uber.com/blog/h3/" },
    { label: "Uber Engineering: Ringpop", url: "https://www.uber.com/blog/ringpop-open-source-nodejs-library/" },
    { label: "Uber Q4 2024 results", url: "https://investor.uber.com/news-events/news/press-release-details/2025/Uber-Announces-Results-for-Fourth-Quarter-and-Full-Year-2024/default.aspx" },
  ],
};
