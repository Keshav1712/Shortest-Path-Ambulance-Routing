# Shortest Path Ambulance Routing

**SPAR** — a browser-based ambulance dispatch simulator that finds the fastest
route from an ambulance to the nearest hospital on a city road network, and
re-plans instantly when traffic conditions change.

The project is a side-by-side implementation of **Dijkstra's algorithm** and
**A\* search** on a weighted graph, with a live SVG map, animated vehicle
movement, and an algorithm comparison panel.

![Screenshot of the ambulance route optimizer](assets/screenshot.png)

---

## Overview

Emergency response is a shortest-path problem with a deadline. This project models
a small city as a weighted, undirected graph and asks a simple question:

> Given the ambulance's current junction and three hospitals, which route gets a
> patient to care in the least time?

Every road has a travel time in minutes. Roads can be **clear**, **heavy**
(three times slower), or **blocked** (removed from the graph). The route is
recomputed on demand, so blocking a road and pressing *Dispatch* demonstrates
real-time rerouting.

The entire application is static HTML, CSS, and JavaScript. There is no build
step, no server, and no dependency to install.

---

## Features

- **Two shortest-path algorithms** — Dijkstra and A\*, selectable from the panel.
- **Weighted graph** — travel time is derived from road geometry, not hop count.
- **Dynamic traffic** — click any road to cycle clear → heavy → blocked.
- **Automatic rerouting** — dispatch again after a change and the route adapts.
- **Nearest-hospital selection** — the search stops at whichever hospital is
  reached first, rather than at a fixed destination.
- **Algorithm comparison** — one click runs both algorithms and reports travel
  time, nodes visited, and wall-clock milliseconds.
- **Animated ambulance** — movement is timed per road, so heavy traffic visibly
  slows the vehicle.
- **Route visualisation** — dashed animated polyline with a soft glow, drawn over
  the road network.
- **Live metrics** — destination, total travel time, and nodes visited.
- **Responsive layout** — two columns on desktop, single column below 960 px.
- **Accessible controls** — keyboard-focusable junctions, visible focus rings,
  `aria-live` result announcements, and `prefers-reduced-motion` support.
- **No dependencies** — plain HTML, CSS, and JavaScript.

---

## Algorithms

Both algorithms operate on the same adjacency list and the same cost function,
so their results are directly comparable.

| | Dijkstra | A\* |
|---|---|---|
| Priority | `g(n)` — cost so far | `g(n) + h(n)` — cost so far plus estimate |
| Heuristic | none (`h = 0`) | straight-line distance to the closest hospital |
| Optimal | yes | yes, because the heuristic is admissible |
| Typical nodes visited | more | fewer |
| Worst-case time | `O((V + E) log V)` | `O((V + E) log V)`, usually far less in practice |

### Cost model

Each edge stores a base travel time computed from the distance between its two
junctions:

```
base = straight_line_distance / 10      // 10 pixels per minute
cost = base * multiplier                // 1 clear, 3 heavy, Infinity blocked
```

Blocked edges are excluded from the adjacency list entirely, so they can never be
relaxed.

### Heuristic

A\* estimates the remaining time to the nearest hospital using straight-line
distance divided by the same 10 pixels-per-minute factor:

```
h(n) = min over hospitals h of ( distance(n, h) / 10 )
```

Because a straight line is never longer than the road path between two points,
`h(n)` never overestimates the true cost. The heuristic is therefore
**admissible**, which guarantees that A\* returns an optimal route.

### Search loop

```
dist[start] = 0
open = [(h(start), start)]

while open is not empty:
    u = node in open with the smallest key
    if u is a hospital: stop
    for each neighbour v of u with weight w:
        if dist[u] + w < dist[v]:
            dist[v] = dist[u] + w
            prev[v] = u
            open.push((dist[v] + h(v), v))
```

The path is reconstructed by walking `prev` backwards from the destination. If
the open set empties without reaching a hospital, the network is disconnected and
the UI reports that every route is blocked.

---

## How to run

### Option 1 — open the file

1. Download or clone the repository.
2. Double-click `index.html`, or drag it into any modern browser.

### Option 2 — local server (recommended for development)

```bash
# from the project folder
python -m http.server 8000
```

Then open <http://localhost:8000>.

No npm install, bundler, or environment variables are required.

### Deploying to GitHub Pages

1. Push the repository to GitHub.
2. Open **Settings → Pages**.
3. Set the source to the `main` branch and the `/ (root)` folder.
4. The app will be available at `https://<username>.github.io/<repository>/`.

All asset paths are relative, so the site works from a subdirectory without
changes.

---

## How to use

1. **Place the ambulance** — click any junction circle on the map. The ambulance
   moves there and the previous route is cleared.
2. **Change traffic** — click a road to cycle its state:
   - white — clear
   - amber — heavy traffic, three times slower
   - red dashed — blocked, unusable
3. **Choose an algorithm** — select Dijkstra or A\* in the panel.
4. **Press Dispatch** — the shortest route is computed, drawn on the map, and the
   ambulance drives along it.
5. **Press Compare** — both algorithms run on the current network and a table
   reports minutes, nodes visited, and execution time.
6. **Press Clear traffic** — every road returns to clear and the comparison table
   is reset.

Keyboard users can tab to a junction and press `Enter` or `Space` to place the
ambulance.

---

## Project structure

```
.
├── index.html          # Page structure: header, SVG map, control panel
├── style.css           # Design system, map styling, responsive rules
├── script.js           # Graph model, Dijkstra, A*, rendering, animation
├── assets/
│   └── screenshot.png  # Preview image used in this README
└── README.md
```

### `script.js` at a glance

| Section | Responsibility |
|---|---|
| City data | Builds the 6 × 4 junction grid and the road edges |
| Hospitals | Maps three junction IDs to hospital names |
| `search(algo, start, goals)` | Dijkstra and A\* over the current traffic state |
| Drawing | Renders blocks, roads, labels, hospitals, route, and ambulance |
| `drive(path)` | Animates the ambulance one road at a time |
| Panel | Wires Dispatch, Compare, and Clear traffic to the UI |

### Network size

- 24 junctions arranged in a 6 × 4 grid
- 39 roads: 36 orthogonal plus 3 diagonals
- 3 hospitals: Keshav Hospital (top right), City General (bottom left),
  St. Mary's (centre)
- 2 roads removed from the base grid to create irregular blocks and force
  non-trivial detours

---

## Implementation notes

- **Adjacency list, not a matrix.** The graph is sparse (39 edges over 24 nodes),
  so an adjacency list keeps relaxation cheap and the code readable.
- **Priority queue.** The open set is an array that is sorted before each
  extraction. For a graph this small the difference from a binary heap is
  negligible, and the sorted array keeps the implementation dependency-free and
  easy to audit.
- **Search stops at the first hospital popped.** With non-negative weights, the
  first hospital removed from the open set has the lowest cost of any hospital,
  which is exactly the "nearest hospital" requirement.
- **A\* is compared against the same goal set.** The heuristic takes the minimum
  over all three hospitals, so A\* remains admissible when the nearest hospital
  is not the geometrically closest one.
- **Animation is proportional to cost.** Each leg's duration is `220 + 40 × cost`
  milliseconds, so the vehicle slows down on heavy roads instead of moving at a
  constant speed.
- **Full redraw on change.** `draw()` clears the SVG and rebuilds it from the
  current state. With 24 nodes and 39 edges this is cheap and eliminates a whole
  class of stale-DOM bugs.
- **Single animation handle.** Route animation uses `requestAnimationFrame`, and
  the previous frame is cancelled before a redraw so two animations can never run
  at once.

---

## Complexity

Let `V` be the number of junctions and `E` the number of roads.

| Operation | Cost |
|---|---|
| Build adjacency list | `O(V + E)` |
| Dijkstra | `O((V + E) log V)` with a heap; `O(V² log V + E)` with the sort-per-iteration queue used here |
| A\* | Same worst case, fewer expansions with a good heuristic |
| Path reconstruction | `O(V)` |
| Full redraw | `O(V + E)` |

With `V = 24` and `E = 39`, both algorithms finish in well under a millisecond,
which is why the comparison table reports timings to two decimal places.

---

## Limitations and possible extensions

- The road network is synthetic and small; it is a teaching model, not a map of a
  real city.
- Travel time depends only on distance and a traffic multiplier. It does not model
  turn restrictions, one-way streets, speed limits, or time-of-day patterns.
- Traffic state is manual. A production system would ingest live feeds.
- The network is static at runtime; junctions and roads are defined in code.
- The open set is a sorted array rather than a binary heap.
- State is not persisted, so a page reload resets the map.

Natural next steps would be loading real road data (for example OpenStreetMap),
adding one-way and turn costs, supporting multiple simultaneous ambulances, and
comparing against additional algorithms such as Bellman–Ford or bidirectional
Dijkstra.

---

## License

Released for educational use. Add a license file if you intend to distribute the
project under specific terms.
