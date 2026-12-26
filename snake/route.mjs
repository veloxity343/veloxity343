// Plans the snake's route over the contribution grid.
//
// Rules:
// - The snake moves one cell per step, up/down/left/right, and only within the
//   grid, over real days only. Each life starts in the top-left corner, three
//   segments long, the body coming out of that corner behind the head.
// - Entering a coloured cell eats it, and the snake grows by one segment.
// - It eats strictly by colour, lightest level first: darker cells are walls
//   until every lighter cell is gone. (Only if a light cell is completely
//   walled in by darker ones may it cut through the cheapest darker cell,
//   eating it early. So every cell is always reachable and the plan finishes.)
// - It prefers straight lines: among equally short routes it takes the one
//   with the fewest turns (an L-shape rather than a zigzag staircase).
// - It always heads straight for the nearest cell it's due to eat, steering
//   around its own body (allowing for the body moving out of the way as it
//   goes). It doesn't plan further ahead than that, so it can box itself in.
// - If its body blocks every way to the food, it goes for the food anyway and
//   may crash into itself and die, like in the snake game. (It never eats a
//   darker cell to get out of its own way.) After a short pause
//   it comes back in the top-left corner, small again, and carries on with the
//   cells that are left.

const DIRS = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
];
const DARKER_PENALTY = 10; // cost per level of cutting through a darker cell, when unavoidable
const TURN_COST = 0.01; // breaks ties between equally long routes in favour of fewer turns

export function planRoute(grid, { initialLength = 3, deathPause = 8 } = {}) {
  const W = grid.length;
  const H = 7;
  // Only real days are part of the board: the first and last weeks can be partial,
  // and the days missing from them are walls.
  const inBoard = (x, y) => x >= 0 && x < W && y >= 0 && y < H && grid[x][y] != null;
  const key = (x, y) => y * W + x;
  const pos = (k) => ({ x: k % W, y: Math.floor(k / W) });
  // The top-left corner: the first real day of the first week.
  const CORNER = key(0, grid[0].findIndex((level) => level != null));
  const OFF = -1; // key for a segment still to come out of the corner

  // Uneaten coloured cells: key -> level.
  const food = new Map();
  for (let x = 0; x < W; x++)
    for (let y = 0; y < H; y++) if (grid[x][y] > 0) food.set(key(x, y), grid[x][y]);
  const total = food.size;

  // path[step] is the head's position at each step.
  const path = [];
  const lives = []; // { start, end }: path steps covered by each life
  const deaths = []; // { step, body: [{x, y}] } where and how it died
  const eats = [];
  let body;
  // A new life: the head in the top-left corner, the rest of the body still to
  // come out of it (each segment follows the head's route, so it appears there
  // a step later). If the corner is a cell that's due to be eaten, it's eaten.
  function spawn() {
    const start = path.length;
    path.push(pos(CORNER));
    body = [CORNER, ...Array(initialLength - 1).fill(OFF)];
    lives.push({ start, end: null });
    const level = food.get(CORNER);
    if (level !== undefined && level === currentLevel()) {
      food.delete(CORNER);
      body.push(OFF);
      eats.push({ ...pos(CORNER), level, step: start });
    }
  }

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
  // The way the snake is facing. Coming out of the corner, it faces right.
  const heading = (b) => (b[1] === OFF || b[1] === undefined ? 0 : direction(b[1], b[0]));

  const currentLevel = () => {
    let min = Infinity;
    for (const lv of food.values()) if (lv < min) min = lv;
    return min;
  };

  spawn();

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
      // ...or, if only its body is in the way, at the food anyway, risking a crash...
      findRoute(body, food, level, { ignoreBody: true }) ??
      // ...or, if darker cells wall the lighter ones in, through the cheapest of them.
      findRoute(body, food, level, { strict: false }) ??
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
      // Wait (unseen) while the dead snake blinks, then respawn.
      for (let i = 0; i < deathPause; i++) path.push(pos(CORNER));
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
