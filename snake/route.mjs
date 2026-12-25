// Plans the snake's route over the contribution grid.
//
// Rules:
// - The snake moves one cell per step, up/down/left/right. It may also use a
//   one-cell border around the grid.
// - Entering a coloured cell eats it, and the snake grows by one segment.
// - It goes after the lightest remaining level first. Darker cells are avoided
//   (but not forbidden) until their turn.
// - It tries never to run into itself. Before committing to a route it checks
//   that it could still reach its own tail afterwards, so it doesn't wall
//   itself in. If no route is safe it chases its tail until one opens up.
// - If it is boxed in with no safe move at all, it crashes into itself and
//   dies, like in the snake game. After a short pause it slides back in from
//   the start, small again, and carries on with the cells that are left.
//
// Options:
//   lookahead (default true): check that a route leaves a way to the tail
//     before taking it. With it, the snake almost never dies but coils around
//     more as it gets long. Without it, it takes the short route and dies
//     whenever it boxes itself in.

const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const DARKER_PENALTY = 10; // extra cost per level for crossing a darker cell early

export function planRoute(grid, { initialLength = 4, deathPause = 8, lookahead = true } = {}) {
  const W = grid.length;
  const H = 7;
  // Board coordinates include a one-cell border: x in [-1, W], y in [-1, H].
  const BW = W + 2;
  const BH = H + 2;
  const inBoard = (x, y) => x >= -1 && x <= W && y >= -1 && y <= H;
  const key = (x, y) => (y + 1) * BW + (x + 1);
  const pos = (k) => ({ x: (k % BW) - 1, y: Math.floor(k / BW) - 1 });
  const OFF = -1; // key for a segment that is off the board (during the lead-in)

  // Uneaten coloured cells: key -> level.
  const food = new Map();
  for (let x = 0; x < W; x++)
    for (let y = 0; y < H; y++) if (grid[x][y] > 0) food.set(key(x, y), grid[x][y]);
  const total = food.size;

  // path[step] is the head's position at each step. A new life starts with a
  // lead-in: the snake slides in from off-screen along the top border.
  const path = [];
  const lives = []; // { start, end }: path steps covered by each life
  const deaths = []; // { step, body: [{x, y}] } where and how it died
  let body;
  function spawn() {
    const start = path.length;
    for (let i = initialLength - 1; i >= 0; i--) path.push({ x: -1 - i, y: -1 });
    // body[0] is the head. Off-board segments get the OFF key.
    body = path
      .slice(start)
      .reverse()
      .map((p) => (inBoard(p.x, p.y) ? key(p.x, p.y) : OFF));
    lives.push({ start, end: null });
  }
  spawn();

  const eats = [];
  let stepsSinceEat = 0;
  const stallLimit = BW * BH * 2;

  const neighbours = (k) => {
    const { x, y } = pos(k);
    const out = [];
    for (const [dx, dy] of DIRS) if (inBoard(x + dx, y + dy)) out.push(key(x + dx, y + dy));
    return out;
  };

  const currentLevel = () => {
    let min = Infinity;
    for (const lv of food.values()) if (lv < min) min = lv;
    return min;
  };

  // Cheapest route from the head to a cell of the target level. Accounts for
  // the body moving out of the way over time. ignoreBody: plan through it.
  function findRoute(body, food, level, ignoreBody = false) {
    const n = body.length;
    const index = new Map();
    body.forEach((k, i) => k !== OFF && index.set(k, i));
    const best = new Map([[body[0], 0]]);
    const heap = new MinHeap();
    heap.push({ k: body[0], cost: 0, steps: 0, grown: 0, prev: null });
    while (heap.size) {
      const node = heap.pop();
      if (node.cost > best.get(node.k)) continue;
      if (node.steps > 0 && food.get(node.k) === level) {
        const route = [];
        for (let p = node; p.prev; p = p.prev) route.push(p.k);
        return route.reverse();
      }
      for (const nk of neighbours(node.k)) {
        const steps = node.steps + 1;
        const lv = food.get(nk) ?? 0;
        const grown = node.grown + (lv > 0 ? 1 : 0);
        if (!ignoreBody && index.has(nk)) {
          // Segment i has moved away once the tail has advanced past it.
          const i = index.get(nk);
          if (i < n - steps + node.grown) continue;
        }
        const cost = node.cost + 1 + (lv > level ? DARKER_PENALTY * (lv - level) : 0);
        if (cost < (best.get(nk) ?? Infinity)) {
          best.set(nk, cost);
          heap.push({ k: nk, cost, steps, grown, prev: node });
        }
      }
    }
    return null;
  }

  // Moves a copy of the snake along a route; returns the new body.
  function simulate(body, food, route) {
    const b = body.slice();
    const eaten = new Set();
    for (const k of route) {
      const grows = food.has(k) && !eaten.has(k);
      if (grows) eaten.add(k);
      else b.pop();
      b.unshift(k);
    }
    return b;
  }

  // Can the head still reach the tail? If so the snake can't be trapped,
  // because it can always follow its own tail around.
  function tailReachable(b) {
    const tail = b[b.length - 1];
    if (tail === OFF) return true;
    const blocked = new Set(b.slice(1, -1));
    const seen = new Set([b[0]]);
    const queue = [b[0]];
    while (queue.length) {
      const k = queue.shift();
      for (const nk of neighbours(k)) {
        if (nk === tail) return true;
        if (seen.has(nk) || blocked.has(nk)) continue;
        seen.add(nk);
        queue.push(nk);
      }
    }
    return false;
  }

  function freeArea(b) {
    const blocked = new Set(b);
    const seen = new Set([b[0]]);
    const queue = [b[0]];
    while (queue.length) {
      const k = queue.shift();
      for (const nk of neighbours(k)) {
        if (seen.has(nk) || blocked.has(nk)) continue;
        seen.add(nk);
        queue.push(nk);
      }
    }
    return seen.size;
  }

  // Moves into which the snake would not hit itself this step.
  function safeMoves(body, food) {
    const tail = body[body.length - 1];
    return neighbours(body[0]).filter((k) => {
      const i = body.indexOf(k);
      if (i === -1) return true;
      // The tail moves away this step unless the snake grows.
      return k === tail && !food.has(k);
    });
  }

  function chooseMove() {
    const level = currentLevel();
    const route = findRoute(body, food, level);
    if (route && (!lookahead || tailReachable(simulate(body, food, route)) || stepsSinceEat > stallLimit)) {
      return route[0];
    }
    // No safe route right now: chase the tail, keeping as much room as possible.
    const moves = safeMoves(body, food);
    let bestMove = null;
    let bestScore = -Infinity;
    for (const k of moves) {
      const after = simulate(body, food, [k]);
      const score = (tailReachable(after) ? 1e6 : 0) + freeArea(after);
      if (score > bestScore) {
        bestScore = score;
        bestMove = k;
      }
    }
    if (bestMove !== null) return bestMove;
    // Completely boxed in: head for the target anyway, into its own body.
    return findRoute(body, food, level, true)[0];
  }

  while (food.size > 0) {
    const k = chooseMove();
    if (!safeMoves(body, food).includes(k)) {
      // Crash. The body stays where it was, with the head on the crash cell.
      path.push(pos(k));
      const step = path.length - 1;
      lives[lives.length - 1].end = step;
      deaths.push({ step, body: [k, ...body.slice(0, -1)].filter((b) => b !== OFF).map(pos) });
      // Wait off-screen while the dead snake blinks, then respawn.
      for (let i = 0; i < deathPause; i++) path.push({ x: -1 - initialLength, y: -1 });
      spawn();
      stepsSinceEat = 0;
      continue;
    }
    const level = food.get(k);
    if (level !== undefined) {
      food.delete(k);
      stepsSinceEat = 0;
    } else {
      body.pop();
      stepsSinceEat++;
    }
    body.unshift(k);
    const p = pos(k);
    path.push(p);
    if (level !== undefined) eats.push({ ...p, level, step: path.length - 1 });
  }

  lives[lives.length - 1].end = path.length - 1;
  const finalBody = body.filter((k) => k !== OFF).map(pos);
  return { path, eats, lives, deaths, finalBody, initialLength, total };
}

class MinHeap {
  constructor() {
    this.items = [];
  }
  get size() {
    return this.items.length;
  }
  push(item) {
    const a = this.items;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (a[parent].cost <= a[i].cost) break;
      [a[parent], a[i]] = [a[i], a[parent]];
      i = parent;
    }
  }
  pop() {
    const a = this.items;
    const top = a[0];
    const last = a.pop();
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1;
        const r = l + 1;
        let m = i;
        if (l < a.length && a[l].cost < a[m].cost) m = l;
        if (r < a.length && a[r].cost < a[m].cost) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}
