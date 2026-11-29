// Wreckyard scenes and goals: the demo yard the game opens with, the three
// challenge goals the HUD tracks, and the scripted scenes the screenshot
// presets (?shot=cover|build|collapse|flight) stage. Everything is built
// from the same part factories the player uses, so the demo is honest play.
import { WORLD } from './config.js';
import { makeBeam, makeBeamChain, makeBox, makeBall, connectPoints, partCenter } from './parts.js';

export function buildDemoYard(world, parts) {
  // The old tower on the left platform: stacked brick and stone, the thing
  // the Demolish goal wants flat. Rows sit 40 px apart with a 4 px gap
  // between boxes, so the stack settles instead of exploding apart.
  const tower = [];
  const baseX = 200;
  for (let row = 0; row < 8; row++) {
    // Row 0's centre sits exactly one half-height above the ground line
    // minus its corner radius, so its bottom corners rest ON the ground
    // instead of sinking into it and kicking the stack apart.
    const y = WORLD.groundY - 30 - row * 40;
    const box = makeBox(world, baseX, y, row % 2 === 0 ? 'brick' : 'stone');
    if (box) {
      parts.push(box);
      tower.push(box);
    }
  }

  // Weld the tower into one structure: vertical and diagonal links between
  // neighbouring boxes, all sharing the first box's group so no two tower
  // corners ever push each other apart. It stands as one building until
  // TNT, the wrecking ball or a quake breaks its welds.
  if (tower.length > 1) {
    const gid = tower[0].id;
    for (const part of tower) {
      for (const p of part.points) p.group = gid;
      for (const s of part.sticks) s.group = gid;
    }
    for (let i = 0; i < tower.length - 1; i++) {
      const lower = tower[i];
      const upper = tower[i + 1];
      connectPoints(world, lower.points[0], upper.points[3], 3.0, 'steel');
      connectPoints(world, lower.points[1], upper.points[2], 3.0, 'steel');
      connectPoints(world, lower.points[0], upper.points[2], 2.5, 'steel');
      connectPoints(world, lower.points[1], upper.points[3], 2.5, 'steel');
    }
  }

  // A half-finished bridge: a beam chain pinned to both cliff edges, so it
  // hangs as one span instead of loose planks falling into the canyon.
  const bridge = makeBeamChain(
    world,
    [
      [500, WORLD.groundY - 130],
      [560, WORLD.groundY - 134],
      [620, WORLD.groundY - 136],
      [680, WORLD.groundY - 134],
    ],
    'wood',
    true,
  );
  parts.push(...bridge);

  // A ramp on the right, pinned at both ends, and a little cart (box + two
  // wheels on axles) ready to roll down it.
  const ramp = makeBeam(world, 900, WORLD.groundY - 10, 1060, WORLD.groundY - 150, 'steel', true);
  if (ramp) parts.push(ramp);
  const cartBody = makeBox(world, 995, 560, 'brick');
  if (cartBody) {
    parts.push(cartBody);
    const w1 = makeBall(world, 962, 600, 'wheel');
    const w2 = makeBall(world, 1028, 566, 'wheel');
    if (w1) parts.push(w1);
    if (w2) parts.push(w2);
    // Wheels ride as part of the cart: same group, so they never collide
    // with the body sticks they sit inside.
    if (w1) {
      connectPoints(world, cartBody.points[3], w1.points[0]);
      w1.points[0].group = cartBody.id;
    }
    if (w2) {
      connectPoints(world, cartBody.points[2], w2.points[0]);
      w2.points[0].group = cartBody.id;
    }
  }

  // Loose balls scattered on the ground so the first frame already moves.
  for (const [x, y] of [[420, 620], [460, 580], [840, 640]]) {
    const ball = makeBall(world, x, y, 'ball');
    if (ball) parts.push(ball);
  }
  return { tower, bridge, cartBody };
}

export function buildCoverScene(world, parts) {
  const demo = buildDemoYard(world, parts);
  // Finish the bridge all the way across, pinned to the far cliff, then
  // launch the cart off the ramp.
  const finish = makeBeamChain(
    world,
    [
      [680, WORLD.groundY - 134],
      [740, WORLD.groundY - 138],
      [800, WORLD.groundY - 136],
    ],
    'steel',
    true,
  );
  parts.push(...finish);
  // Join the two chains where they meet, or the bridge looks whole but is
  // two separate spans and the goal check rightly refuses it.
  if (demo.bridge.length > 0 && finish.length > 0) {
    const end = demo.bridge[demo.bridge.length - 1].points[1];
    const start = finish[0].points[0];
    connectPoints(world, end, start, 2.5, 'steel');
  }
  if (demo.cartBody) {
    for (const p of demo.cartBody.points) {
      p.px -= 9;
      p.py -= 4;
    }
  }
  return demo;
}

export function buildCollapseScene(world, parts) {
  const demo = buildDemoYard(world, parts);
  const tnt = makeBox(world, 200, WORLD.groundY - 30, 'tnt');
  if (tnt) {
    parts.push(tnt);
    const c = partCenter(tnt);
    world.explode(c.x, c.y, 190, 26);
  }
  return demo;
}

export function buildFlightScene(world, parts) {
  const demo = buildDemoYard(world, parts);
  if (demo.cartBody) {
    // Launch the cart up and to the right, fast: it leaves the ramp with
    // a long arc instead of dropping straight down.
    for (const p of demo.cartBody.points) {
      p.x += 50;
      p.y -= 110;
      p.px = p.x - 13;
      p.py = p.y + 10;
    }
  }
  const ball = makeBall(world, 660, 420, 'ball');
  if (ball) parts.push(ball);
  return demo;
}

// --- Goal checks, run once a second from main.js --------------------------

export function bridgeSpansGap(world) {
  // A span is a connected path of live sticks, low enough to walk across,
  // joining a point on the left cliff to a point on the right cliff. A
  // single long beam counts, and so does a chain of short beams.
  const adj = new Map();
  const link = (a, b) => {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a).push(b);
  };
  for (const s of world.sticks) {
    if (s.broken) continue;
    if (Math.min(s.a.y, s.b.y) > WORLD.groundY - 60) continue;
    link(s.a, s.b);
    link(s.b, s.a);
  }
  const seen = new Set();
  const queue = [];
  for (const p of world.particles) {
    if (!p.dead && p.x < WORLD.gapX0 && p.y < WORLD.groundY - 60 && adj.has(p)) {
      seen.add(p);
      queue.push(p);
    }
  }
  while (queue.length > 0) {
    const p = queue.pop();
    if (p.x > WORLD.gapX1) return true;
    for (const q of adj.get(p) || []) {
      if (!seen.has(q)) {
        seen.add(q);
        queue.push(q);
      }
    }
  }
  return false;
}

export function towerTopHeight(world, parts) {
  // Only structure counts: boxes and beams. A ball or wheel flung into the
  // air must never trigger the tower goal by itself.
  let top = WORLD.groundY;
  const structural = new Set();
  if (parts) {
    for (const part of parts) {
      if (part.kind === 'box' || part.kind === 'beam') {
        for (const p of part.points) structural.add(p);
      }
    }
  }
  for (const p of world.particles) {
    if (p.dead || p.fixed) continue;
    if (parts && !structural.has(p)) continue;
    if (p.x < 60 || p.x > 540) continue;
    if (p.y < top) top = p.y;
  }
  return WORLD.groundY - top;
}

export function towerDemolished(demoTower) {
  if (!demoTower || demoTower.length === 0) return false;
  let broken = 0;
  let total = 0;
  for (const part of demoTower) {
    for (const s of part.sticks) {
      total++;
      if (s.broken) broken++;
    }
  }
  return total > 0 && broken / total > 0.6;
}
