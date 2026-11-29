// Wreckyard physics: a small Verlet engine written for this game.
// Points carry their previous position (that is the velocity), sticks hold
// pairs of points at a rest length, and boxes are four points plus six
// sticks. Every step: gravity, verlet integration, stick relaxation,
// collisions with the ground, walls and the canyon gap, then break checks.
// No library, no network, deterministic for a fixed seed and step count.
import { WORLD } from './config.js';

export class Particle {
  constructor(x, y, radius = 6, fixed = false) {
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.r = radius;
    this.fixed = fixed;
    this.bounce = 0.25;
    this.dead = false;
    // group: the part this point belongs to (0 = none). solid: only balls
    // and wheels rest on sticks; box corners must sit flush on other boxes
    // and are never pushed out of a stick, or stacks explode.
    this.group = 0;
    this.solid = false;
  }
  get vx() {
    return this.x - this.px;
  }
  get vy() {
    return this.y - this.py;
  }
}

export class Stick {
  constructor(a, b, strength = 1.5, kind = 'wood', group = 0) {
    this.a = a;
    this.b = b;
    this.rest = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    this.strength = strength;
    this.kind = kind;
    this.group = group;
    this.broken = false;
  }
  strain() {
    const d = Math.hypot(this.b.x - this.a.x, this.b.y - this.a.y);
    return d / this.rest;
  }
}

export class PhysicsWorld {
  constructor() {
    this.particles = [];
    this.sticks = [];
    this.gravity = WORLD.gravity;
    this.running = true;
    this.shake = 0;
    this.wind = 0;
    this.onBreak = null;
    this.onImpact = null;
  }

  clear() {
    this.particles = [];
    this.sticks = [];
    this.shake = 0;
    this.wind = 0;
  }

  addParticle(p) {
    if (this.particles.length >= WORLD.maxParticles) return null;
    this.particles.push(p);
    return p;
  }

  addStick(s) {
    if (this.sticks.length >= WORLD.maxSticks) return null;
    this.sticks.push(s);
    return s;
  }

  removeParticle(p) {
    p.dead = true;
    for (const s of this.sticks) {
      if (s.a === p || s.b === p) s.broken = true;
    }
  }

  particlesNear(x, y, radius) {
    const out = [];
    for (const p of this.particles) {
      if (p.dead || p.fixed) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      if (dx * dx + dy * dy < radius * radius) out.push(p);
    }
    return out;
  }

  explode(x, y, radius, power) {
    let broken = 0;
    for (const p of this.particles) {
      if (p.dead || p.fixed) continue;
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < radius) {
        const f = (1 - d / radius) * power;
        p.px -= (dx / d) * f;
        p.py -= (dy / d) * f - f * 0.55;
      }
    }
    for (const s of this.sticks) {
      if (s.broken) continue;
      const mx = (s.a.x + s.b.x) / 2;
      const my = (s.a.y + s.b.y) / 2;
      if (Math.hypot(mx - x, my - y) < radius * 0.85) {
        s.broken = true;
        broken++;
        if (this.onBreak) this.onBreak(mx, my, s.kind);
      }
    }
    this.shake = Math.max(this.shake, 16);
    return broken;
  }

  step() {
    if (!this.running) return;
    const g = this.gravity;
    for (const p of this.particles) {
      if (p.dead || p.fixed) continue;
      const vx = (p.x - p.px) * WORLD.airDrag;
      const vy = (p.y - p.py) * WORLD.airDrag;
      p.px = p.x;
      p.py = p.y;
      p.x += vx + this.wind;
      p.y += vy + g;
    }
    this.wind *= 0.94;
    for (let i = 0; i < WORLD.iterations; i++) this.relaxSticks();
    this.collide();
    this.breakSticks();
    this.particles = this.particles.filter((p) => !p.dead);
    this.sticks = this.sticks.filter((s) => !s.broken);
    if (this.shake > 0) this.shake *= 0.86;
    if (this.shake < 0.3) this.shake = 0;
  }

  relaxSticks() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      const a = s.a;
      const b = s.b;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy) || 0.0001;
      const diff = (d - s.rest) / d;
      const wa = a.fixed ? 0 : 0.5;
      const wb = b.fixed ? 0 : 0.5;
      const sum = wa + wb;
      if (sum === 0) continue;
      const ox = dx * diff;
      const oy = dy * diff;
      a.x += ox * (wa / sum);
      a.y += oy * (wa / sum);
      b.x -= ox * (wb / sum);
      b.y -= oy * (wb / sum);
    }
  }

  collide() {
    const ps = this.particles;
    for (const p of ps) {
      if (p.dead || p.fixed) continue;
      const overGap = p.x > WORLD.gapX0 && p.x < WORLD.gapX1;
      if (p.y + p.r > WORLD.groundY && !overGap) {
        const impact = p.y - p.py;
        p.y = WORLD.groundY - p.r;
        p.py = p.y + impact * -p.bounce;
        p.px += (p.x - p.px) * (1 - WORLD.groundFriction);
        if (impact > 7 && this.onImpact) this.onImpact(p.x, p.y + p.r, impact);
      }
      if (p.y + p.r > WORLD.height + 80) {
        // Fell into the canyon: sink and vanish instead of piling up forever.
        p.dead = true;
      }
      if (p.x - p.r < 0) {
        p.x = p.r;
        p.px = p.x + (p.x - p.px) * -0.4;
      }
      if (p.x + p.r > WORLD.width) {
        p.x = WORLD.width - p.r;
        p.px = p.x + (p.x - p.px) * -0.4;
      }
      if (p.y - p.r < 0) {
        p.y = p.r;
        p.py = p.y + (p.y - p.py) * -0.3;
      }
    }
    // Solid particles (balls, wheels) rest on sticks: a ball dropped on a
    // bridge deck or a wheel on the ramp must roll on the beam, not fall
    // through it. Box corners never take this push, and a part never
    // collides with its own sticks (a cart's wheels ride inside its body).
    for (const p of ps) {
      if (p.dead || p.fixed || !p.solid) continue;
      for (const s of this.sticks) {
        if (s.broken) continue;
        if (p.group !== 0 && p.group === s.group) continue;
        const ax = s.a.x;
        const ay = s.a.y;
        const bx = s.b.x;
        const by = s.b.y;
        const abx = bx - ax;
        const aby = by - ay;
        const len2 = abx * abx + aby * aby || 0.0001;
        let t = ((p.x - ax) * abx + (p.y - ay) * aby) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + abx * t;
        const cy = ay + aby * t;
        const dx = p.x - cx;
        const dy = p.y - cy;
        const min = p.r + 4;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = (min - d) / d;
          p.x += dx * push;
          p.y += dy * push;
          // Kill the velocity into the beam so things settle on it.
          const pvx = p.x - p.px;
          const pvy = p.y - p.py;
          const nx = dx / d;
          const ny = dy / d;
          const into = pvx * nx + pvy * ny;
          if (into < 0) {
            p.px = p.x - (pvx - into * nx * (1 + p.bounce));
            p.py = p.y - (pvy - into * ny * (1 + p.bounce));
          }
        }
      }
    }
    // Soft push-apart between chunky particles so balls, wheels and box
    // corners stack instead of sinking through each other.
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.dead || a.r < 10) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (b.dead || b.r < 10) continue;
        // Parts welded into one group (the demo tower) never shove each
        // other apart: their corners sit 4 px apart by design, far inside
        // the 19 px push-apart distance, and the push would blast the
        // stack sideways. Their sticks hold them together instead.
        if (a.group !== 0 && a.group === b.group) continue;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 > 0.01 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = (min - d) / d / 2;
          const wa = a.fixed ? 0 : 1;
          const wb = b.fixed ? 0 : 1;
          const sum = wa + wb || 1;
          a.x -= dx * push * (wa / sum) * 2 * 0.5;
          a.y -= dy * push * (wa / sum) * 2 * 0.5;
          b.x += dx * push * (wb / sum) * 2 * 0.5;
          b.y += dy * push * (wb / sum) * 2 * 0.5;
        }
      }
    }
  }

  breakSticks() {
    for (const s of this.sticks) {
      if (s.broken) continue;
      const strain = s.strain();
      const limit = s.strength;
      if (strain > limit || strain < 2 - limit) {
        s.broken = true;
        if (this.onBreak) {
          this.onBreak((s.a.x + s.b.x) / 2, (s.a.y + s.b.y) / 2, s.kind);
        }
      }
    }
  }
}
