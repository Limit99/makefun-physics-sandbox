// Wreckyard part factories: every thing the player can spawn is built here
// from physics particles and sticks, and registered in a Part record the
// renderer and the goals read. A Part is one visible object: a beam (2
// points, 1 stick), a box (4 points, 6 sticks), a ball or a wheel (1 point),
// or a TNT crate (a box that can detonate).
import { MATERIALS } from './config.js';
import { Particle, Stick } from './physics.js';

let partId = 1;

export function makeBeam(world, x0, y0, x1, y1, materialKey, fixedEnds = false) {
  const mat = MATERIALS[materialKey];
  const len = Math.hypot(x1 - x0, y1 - y0);
  if (len < 24) return null;
  const a = world.addParticle(new Particle(x0, y0, 5, fixedEnds));
  const b = world.addParticle(new Particle(x1, y1, 5, fixedEnds));
  if (!a || !b) return null;
  const id = partId++;
  a.group = id;
  b.group = id;
  const stick = world.addStick(new Stick(a, b, mat.strength, materialKey, id));
  if (!stick) return null;
  return {
    id,
    kind: 'beam',
    material: materialKey,
    points: [a, b],
    sticks: [stick],
    born: performance.now(),
  };
}

// A chain of beams sharing endpoints, so a bridge is one connected span
// instead of loose planks. The end points can be pinned to the cliffs.
export function makeBeamChain(world, points, materialKey, fixEnds = false) {
  const mat = MATERIALS[materialKey];
  const parts = [];
  const particles = [];
  for (let i = 0; i < points.length; i++) {
    const fixed = fixEnds && (i === 0 || i === points.length - 1);
    const p = world.addParticle(new Particle(points[i][0], points[i][1], 5, fixed));
    if (!p) return parts;
    particles.push(p);
  }
  for (let i = 0; i < particles.length - 1; i++) {
    const id = partId++;
    particles[i].group = id;
    particles[i + 1].group = id;
    const stick = world.addStick(new Stick(particles[i], particles[i + 1], mat.strength, materialKey, id));
    if (!stick) continue;
    parts.push({
      id,
      kind: 'beam',
      material: materialKey,
      points: [particles[i], particles[i + 1]],
      sticks: [stick],
      born: performance.now(),
    });
  }
  return parts;
}

// Join two points from different parts (cart body to its wheels) so the
// assembly moves as one vehicle instead of falling apart. The link carries
// the first point's group, so the joined parts stop colliding with each
// other as strangers and ride as one group.
export function connectPoints(world, p, q, strength = 2.2, kind = 'steel') {
  return world.addStick(new Stick(p, q, strength, kind, p.group || 0));
}

export function makeBox(world, cx, cy, materialKey) {
  const mat = MATERIALS[materialKey];
  // Beam materials carry no box size; a box asked of one falls back to a
  // standard 64 x 44 crate so no coordinate ever goes NaN.
  const w = (mat.width ?? 64) / 2;
  const h = (mat.height ?? 44) / 2;
  const pts = [
    world.addParticle(new Particle(cx - w, cy - h, 7)),
    world.addParticle(new Particle(cx + w, cy - h, 7)),
    world.addParticle(new Particle(cx + w, cy + h, 12)),
    world.addParticle(new Particle(cx - w, cy + h, 12)),
  ];
  if (pts.some((p) => !p)) return null;
  const id = partId++;
  for (const p of pts) p.group = id;
  const sticks = [];
  const link = (i, j, strength) => {
    const s = world.addStick(new Stick(pts[i], pts[j], strength, materialKey, id));
    if (s) sticks.push(s);
  };
  link(0, 1, mat.strength);
  link(1, 2, mat.strength);
  link(2, 3, mat.strength);
  link(3, 0, mat.strength);
  link(0, 2, mat.strength * 0.9);
  link(1, 3, mat.strength * 0.9);
  return {
    id,
    kind: materialKey === 'tnt' ? 'tnt' : 'box',
    material: materialKey,
    points: pts,
    sticks,
    fuse: 0,
    born: performance.now(),
  };
}

export function makeBall(world, x, y, materialKey) {
  const mat = MATERIALS[materialKey];
  const p = world.addParticle(new Particle(x, y, mat.radius));
  if (!p) return null;
  p.bounce = mat.bounce ?? 0.5;
  p.solid = true;
  const id = partId++;
  p.group = id;
  return {
    id,
    kind: materialKey === 'wheel' ? 'wheel' : 'ball',
    material: materialKey,
    points: [p],
    sticks: [],
    angle: 0,
    born: performance.now(),
  };
}

export function spawnPart(world, materialKey, x, y, x1 = null, y1 = null) {
  const mat = MATERIALS[materialKey];
  if (!mat) return null;
  if (mat.kind === 'beam') return makeBeam(world, x, y, x1, y1, materialKey);
  if (mat.kind === 'box') return makeBox(world, x, y, materialKey);
  return makeBall(world, x, y, materialKey);
}

// The wrecking ball: a heavy ball on a chain from the crane pivot. The
// chain is a single strong stick; the pivot point is fixed in the air.
export function makeWreckingBall(world, pivotX, pivotY) {
  const pivot = world.addParticle(new Particle(pivotX, pivotY, 4, true));
  const ball = world.addParticle(new Particle(pivotX + 120, pivotY + 190, 30));
  if (!pivot || !ball) return null;
  ball.bounce = 0.3;
  const chain = world.addStick(new Stick(pivot, ball, 4.5, 'steel'));
  return { pivot, ball, chain, kind: 'wrecker' };
}

export function partCenter(part) {
  let x = 0;
  let y = 0;
  for (const p of part.points) {
    x += p.x;
    y += p.y;
  }
  return { x: x / part.points.length, y: y / part.points.length };
}

export function partIsGone(part) {
  return part.points.every((p) => p.dead);
}
