/* ---------- City data ---------- */
const COLS = 6, ROWS = 4, GAP = 120;
const nodes = [], edges = [];

for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    nodes.push({ id: r * COLS + c, x: 70 + c * GAP, y: 70 + r * GAP });
  }
}
const nid = (r, c) => r * COLS + c;

function addEdge(a, b) {
  const d = Math.hypot(nodes[a].x - nodes[b].x, nodes[a].y - nodes[b].y);
  edges.push({ a, b, base: d / 10, mult: 1 });   // base = travel time in minutes
}
for (let r = 0; r < ROWS; r++) {
  for (let c = 0; c < COLS; c++) {
    if (c < COLS - 1 && !(r === 1 && c === 2)) addEdge(nid(r, c), nid(r, c + 1));
    if (r < ROWS - 1 && !(r === 1 && c === 4)) addEdge(nid(r, c), nid(r + 1, c));
  }
}
addEdge(nid(0, 1), nid(1, 2));
addEdge(nid(2, 3), nid(3, 4));
addEdge(nid(1, 4), nid(2, 5));

const hospitals = new Map([
  [nid(0, 5), 'Keshav Hospital'],
  [nid(3, 0), 'City General'],
  [nid(2, 3), "St. Mary's"]
]);

let ambulance = nid(0, 0);
let route = [];
let timer = null;

const cost = e => e.base * e.mult;   // mult: 1 clear, 3 heavy, Infinity blocked

/* ---------- Shortest path: Dijkstra and A* ---------- */
function search(algo, start, goals) {
  const t0 = performance.now();

  const adj = nodes.map(() => []);
  edges.forEach(e => {
    const w = cost(e);
    if (w !== Infinity) {
      adj[e.a].push([e.b, w]);
      adj[e.b].push([e.a, w]);
    }
  });

  // A* guess: straight-line time to the closest hospital. Dijkstra uses 0.
  const guess = u => {
    if (algo !== 'astar') return 0;
    let best = Infinity;
    goals.forEach((_, g) => {
      best = Math.min(best, Math.hypot(nodes[u].x - nodes[g].x, nodes[u].y - nodes[g].y) / 10);
    });
    return best;
  };

  const dist = nodes.map(() => Infinity);
  const prev = nodes.map(() => -1);
  const closed = new Set();
  const open = [[guess(start), start]];
  dist[start] = 0;
  let visited = 0, found = -1;

  while (open.length) {
    open.sort((p, q) => p[0] - q[0]);
    const u = open.shift()[1];
    if (closed.has(u)) continue;
    closed.add(u);
    visited++;
    if (goals.has(u)) { found = u; break; }
    for (const [v, w] of adj[u]) {
      if (dist[u] + w < dist[v]) {
        dist[v] = dist[u] + w;
        prev[v] = u;
        open.push([dist[v] + guess(v), v]);
      }
    }
  }

  const ms = performance.now() - t0;
  if (found < 0) return { path: [], total: Infinity, visited, ms, dest: -1 };

  const path = [];
  for (let u = found; u !== -1; u = prev[u]) path.unshift(u);
  return { path, total: dist[found], visited, ms, dest: found };
}

/* ---------- Drawing ---------- */
const svg = document.getElementById('map');
const NS = 'http://www.w3.org/2000/svg';

function make(tag, attrs, parent) {
  const n = document.createElementNS(NS, tag);
  for (const k in attrs) n.setAttribute(k, attrs[k]);
  (parent || svg).appendChild(n);
  return n;
}
const onRoute = e => route.some((p, i) => i < route.length - 1 &&
  ((e.a === p && e.b === route[i + 1]) || (e.b === p && e.a === route[i + 1])));

function drawBackground() {
  // city blocks sit inside each grid cell
  for (let r = 0; r < ROWS - 1; r++) {
    for (let c = 0; c < COLS - 1; c++) {
      let fill = 'var(--block)';
      if (r === 0 && c === 2) fill = 'var(--park)';
      if (r === 2 && c === 4) fill = 'var(--water)';
      make('rect', {
        x: 70 + c * GAP + 14, y: 70 + r * GAP + 14,
        width: GAP - 28, height: GAP - 28, rx: 5, fill
      });
    }
  }
}

function drawRoads() {
  edges.forEach(e => {
    const A = nodes[e.a], B = nodes[e.b];
    const line = { x1: A.x, y1: A.y, x2: B.x, y2: B.y };

    make('line', { ...line, class: 'road-casing', 'stroke-width': 16 });

    let fill = 'var(--road)';
    if (e.mult === 3) fill = 'var(--slow)';
    make('line', { ...line, class: 'road-fill', 'stroke-width': 11, style: 'stroke:' + fill });

    if (e.mult === Infinity) {
      make('line', { ...line, 'stroke-width': 11, stroke: 'var(--shut)', 'stroke-dasharray': '6 8', 'stroke-linecap': 'butt' });
    }

    const hit = make('line', { ...line, class: 'road-hit' });
    make('line', { ...line, class: 'road-hint' });
    hit.setAttribute('title', 'Click to cycle traffic: clear, heavy, blocked');
    hit.addEventListener('click', () => {
      e.mult = e.mult === 1 ? 3 : (e.mult === 3 ? Infinity : 1);
      route = [];
      draw();
      show('Road updated. Press Dispatch to find a new route.');
    });
  });
}

function drawRoute() {
  if (route.length < 2) return;
  const pts = route.map(i => nodes[i].x + ',' + nodes[i].y).join(' ');
  make('polyline', { points: pts, class: 'route-glow' });
  make('polyline', { points: pts, class: 'route-line' });
}

function drawLabels() {
  edges.forEach(e => {
    if (e.mult === Infinity) return;
    const A = nodes[e.a], B = nodes[e.b];
    const t = make('text', {
      x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 + 3.5,
      'text-anchor': 'middle', class: 'time-tag'
    });
    t.textContent = cost(e).toFixed(1);
  });
}

function drawPlaces() {
  nodes.forEach(n => {
    if (hospitals.has(n.id)) {
      const g = make('g', { transform: `translate(${n.x},${n.y})` });
      make('rect', { x: -15, y: -15, width: 30, height: 30, rx: 5, fill: 'var(--hosp)', stroke: '#fff', 'stroke-width': 2 }, g);
      make('path', { d: 'M-2 -9h4v7h7v4h-7v7h-4v-7h-7v-4h7z', fill: '#fff' }, g);
      const t = make('text', {
        x: n.x > 560 ? 16 : (n.x < 140 ? -16 : 0),
        y: 30,
        'text-anchor': n.x > 560 ? 'end' : (n.x < 140 ? 'start' : 'middle'),
        class: 'place-name'
      }, g);
      t.textContent = hospitals.get(n.id);
    } else if (n.id !== ambulance) {
      const place = () => {
        ambulance = n.id;
        route = [];
        draw();
        show('Ambulance placed. Press Dispatch.');
      };
      const j = make('circle', {
        cx: n.x, cy: n.y, r: 7, class: 'junction',
        role: 'button', tabindex: '0',
        'aria-label': 'Place the ambulance at this junction'
      });
      j.addEventListener('click', place);
      j.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); place(); }
      });
    }
  });

  const a = nodes[ambulance];
  const car = make('g', { id: 'car', transform: `translate(${a.x},${a.y})` });
  make('circle', { r: 15, class: 'car-pulse' }, car);
  make('circle', { r: 15, fill: '#fff', stroke: 'var(--route)', 'stroke-width': 3 }, car);
  make('path', { d: 'M-2.5 -8h5v5.5h5.5v5h-5.5v5.5h-5v-5.5h-5.5v-5h5.5z', fill: 'var(--route)' }, car);
}

function draw() {
  if (timer) { cancelAnimationFrame(timer); clearInterval(timer); timer = null; }
  svg.innerHTML = '';
  drawBackground();
  drawRoads();
  drawRoute();
  drawLabels();
  drawPlaces();
}

/* ---------- Ambulance movement ---------- */
function drive(path) {
  const car = document.getElementById('car');
  if (!car || path.length < 2) return;

  // One leg per road, timed by its cost: heavy traffic visibly slows the car.
  const legs = [];
  for (let k = 0; k < path.length - 1; k++) {
    const e = edges.find(x =>
      (x.a === path[k] && x.b === path[k + 1]) ||
      (x.b === path[k] && x.a === path[k + 1]));
    const w = e && isFinite(cost(e)) ? cost(e) : 12;
    legs.push({ a: nodes[path[k]], b: nodes[path[k + 1]], dur: 220 + 40 * w });
  }

  const start = performance.now();
  const frame = now => {
    let t = now - start;
    let s = 0;
    while (s < legs.length && t >= legs[s].dur) { t -= legs[s].dur; s++; }
    if (s >= legs.length) {
      const end = legs[legs.length - 1].b;
      car.setAttribute('transform', `translate(${end.x},${end.y})`);
      timer = null;
      return;
    }
    const f = t / legs[s].dur;
    const A = legs[s].a, B = legs[s].b;
    car.setAttribute('transform',
      `translate(${A.x + (B.x - A.x) * f},${A.y + (B.y - A.y) * f})`);
    timer = requestAnimationFrame(frame);
  };
  timer = requestAnimationFrame(frame);
}

/* ---------- Panel ---------- */
const $ = id => document.getElementById(id);
function show(text) { $('msg').textContent = text; }

$('go').onclick = () => {
  const r = search($('algo').value, ambulance, hospitals);
  if (!r.path.length) {
    route = []; draw();
    show('No route. Every road to a hospital is blocked. Clear some traffic.');
    $('dest').textContent = '-'; $('time').textContent = '-'; $('seen').textContent = r.visited;
    return;
  }
  route = r.path;
  draw();
  drive(route);
  show('Route found.');
  $('dest').textContent = hospitals.get(r.dest);
  $('time').textContent = r.total.toFixed(1) + ' min';
  $('seen').textContent = r.visited;
};

$('cmp').onclick = () => {
  const d = search('dijkstra', ambulance, hospitals);
  const a = search('astar', ambulance, hospitals);
  const row = (name, r) =>
    `<tr><td>${name}</td><td>${r.total === Infinity ? '-' : r.total.toFixed(1)}</td><td>${r.visited}</td><td>${r.ms.toFixed(2)}</td></tr>`;
  $('tbl').innerHTML =
    '<tr><th>Algorithm</th><th>Minutes</th><th>Visited</th><th>ms</th></tr>' +
    row('Dijkstra', d) + row('A*', a);
  show('Both reach the same time. A* usually visits fewer nodes.');
};

$('rst').onclick = () => {
  edges.forEach(e => { e.mult = 1; });
  route = [];
  $('tbl').innerHTML = '';
  draw();
  show('Traffic cleared.');
};

draw();
