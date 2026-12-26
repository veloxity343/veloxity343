// Plans the snake's route over the contribution grid.
//
// Rules:
// - The snake moves one cell per step, up/down/left/right. It may also use a
//   one-cell border around the grid.
// - Entering a coloured cell eats it, and the snake grows by one segment.
// - It eats strictly by colour, lightest level first: darker cells are walls
//   until every lighter cell is gone. (Only if a light cell is completely
//   walled in by darker ones may it cut through the cheapest darker cell.)
// - It prefers straight lines: among equally short routes it takes the one
//   with the fewest turns (an L-shape rather than a zigzag staircase).
// - It always heads straight for the nearest cell it's due to eat, steering
//   around its own body (allowing for the body moving out of the way as it
//   goes). It doesn't plan further ahead than that, so it can box itself in.
// - If its body blocks every way to the food, it goes for the food anyway,
//   crashes into itself and dies, like in the snake game. After a short pause
//   it slides back in from the start, small again, and carries on with the
//   cells that are left.

const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const DARKER_PENALTY = 10; // cost per level of cutting through a darker cell, when unavoidable
const TURN_COST = 0.01; // breaks ties between equally long routes in favour of fewer turns

export function planRoute(grid, { initialLength = 4, deathPause = 8 } = {}) {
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

  const neighbours = (k) => {
    const { x, y } = pos(k);
    const out = [];
    for (const [dx, dy] of DIRS) if (inBoard(x + dx, y + dy)) out.push(key(x + dx, y + dy));
    return out;
  };

  // Index into DIRS of the move from cell a to neighbouring cell b.
  const direction = (a, b) => {
    const p = pos(a);
    const q = pos(b);
    return DIRS.findIndex(([dx, dy]) => p.x + dx === q.x && p.y + dy === q.y);
  };
  // The way the snake is facing. During the lead-in it is moving right.
  const heading = (b) => (b[1] === OFF || b[1] === undefined ? 0 : direction(b[1], b[0]));

  const currentLevel = () => {
    let min = Infinity;
    for (const lv of food.values()) if (lv < min) min = lv;
    return min;
  };

  // A darker cell that isn't due to be eaten yet.
  const isWall = (k, level) => (food.get(k) ?? 0) > level;

  // Cheapest route from the head to a cell of the target level. Accounts for
  // the body moving out of the way over time. strict: darker cells are walls;
  // otherwise they cost extra. ignoreBody: plan through the body.
  function findRoute(body, food, level, { strict = true, ignoreBody = false } = {}) {
    const n = body.length;
    const index = new Map();
    body.forEach((k, i) => k !== OFF && index.set(k, i));
    // Search states are (cell, heading), so turns can be counted.
    const state = (k, dir) => k * 4 + dir;
    const start = { k: body[0], dir: heading(body), cost: 0, steps: 0, grown: 0, prev: null };
    const best = new Map([[state(start.k, start.dir), 0]]);
    const heap = new MinHeap();
    heap.push(start);
    while (heap.size) {
      const node = heap.pop();
      if (node.cost > best.get(state(node.k, node.dir))) continue;
      if (node.steps > 0 && food.get(node.k) === level) {
        const route = [];
        for (let p = node; p.prev; p = p.prev) route.push(p.k);
        return route.reverse();
      }
      for (const nk of neighbours(node.k)) {
        const dir = direction(node.k, nk);
        const steps = node.steps + 1;
        const lv = food.get(nk) ?? 0;
        const grown = node.grown + (lv > 0 ? 1 : 0);
        if (strict && lv > level) continue;
        if (!ignoreBody && index.has(nk)) {
          // Segment i has moved away once the tail has advanced past it.
          const i = index.get(nk);
          if (i < n - steps + node.grown) continue;
        }
        const cost =
          node.cost +
          1 +
          (dir !== node.dir ? TURN_COST : 0) +
          (lv > level ? DARKER_PENALTY * (lv - level) : 0);
        if (cost < (best.get(state(nk, dir)) ?? Infinity)) {
          best.set(state(nk, dir), cost);
          heap.push({ k: nk, dir, cost, steps, grown, prev: node });
        }
      }
    }
    return null;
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
    const route =
      // Around its body, without touching darker cells...
      findRoute(body, food, level) ??
      // ...through a darker cell if the lighter ones are walled in by them...
      findRoute(body, food, level, { strict: false }) ??
      // ...or, if its body is in the way of everything, straight into itself.
      findRoute(body, food, level, { strict: false, ignoreBody: true });
    return route[0];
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
      continue;
    }
    const level = food.get(k);
    if (level !== undefined) food.delete(k);
    else body.pop();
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
