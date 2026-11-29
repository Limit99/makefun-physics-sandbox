// Wreckyard main: wires the world, the renderer, the input and the DOM HUD
// together, runs the 60 fps loop, and tracks score and the three goals.
// The game starts with the demo yard already built and physics running, so
// the first frame is a living construction site, not an empty lot.
import { WORLD, MATERIALS, TOOL_ORDER, GOALS } from './config.js';
import { PhysicsWorld } from './physics.js';
import { makeWreckingBall, partCenter, partIsGone } from './parts.js';
import { buildDemoYard, bridgeSpansGap, towerTopHeight, towerDemolished } from './levels.js';
import { Renderer } from './render.js';
import { InputController } from './input.js';
import { SoundBank } from './audio.js';
import { applyShotPreset, shotFromQuery } from './shots.js';

const canvas = document.getElementById('game');
const statusEl = document.getElementById('status');
const scoreEl = document.getElementById('score');
const goalListEl = document.getElementById('goals');
const hintEl = document.getElementById('hint');
const toolBarEl = document.getElementById('toolbar');
const pausedEl = document.getElementById('paused');

export class WreckyardGame {
  constructor() {
    this.world = new PhysicsWorld();
    this.renderer = new Renderer(canvas);
    this.input = new InputController(this);
    this.sounds = new SoundBank();
    this.parts = [];
    this.effects = [];
    this.tool = 'wood';
    this.score = 0;
    this.builtCount = 0;
    this.brokenCount = 0;
    this.goalsDone = { bridge: false, tower: false, demolish: false };
    this.demoTower = [];
    this.wrecker = null;
    this.wreckerHeld = false;
    this.banner = null;
    this.lowGravity = false;
    this.lastGoalCheck = 0;
    this.world.onBreak = (x, y, kind) => this.onBreak(x, y, kind);
    this.world.onImpact = (x, y, strength) => this.onImpact(x, y, strength);
  }

  start() {
    this.renderer.resize();
    window.addEventListener('resize', () => this.renderer.resize());
    this.input.attach(canvas);
    this.buildToolbar();
    this.buildGoalList();
    this.bindButtons();
    const shot = shotFromQuery();
    if (shot) applyShotPreset(this, shot);
    else {
      buildDemoYard(this.world, this.parts);
      this.wrecker = this.makeWrecker();
      this.demoTower = this.findDemoTower();
    }
    this.selectTool('wood');
    this.updateHud();
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(50, now - last);
      last = now;
      if (this.world.running) {
        const steps = dt >= 25 ? 2 : 1;
        for (let i = 0; i < steps; i++) this.world.step();
      }
      this.updateEffects(dt);
      if (now - this.lastGoalCheck > 1000) {
        this.lastGoalCheck = now;
        this.updateGoals(false);
      }
      this.renderer.draw(this, now);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  makeWrecker() {
    const w = makeWreckingBall(this.world, 1120, 170);
    return w;
  }

  findDemoTower() {
    // The demo tower is the leftmost stack of boxes: the first six box parts.
    return this.parts.filter((p) => p.kind === 'box').slice(0, 6);
  }

  // --- HUD ----------------------------------------------------------------

  buildToolbar() {
    toolBarEl.innerHTML = '';
    for (const id of TOOL_ORDER) {
      const mat = MATERIALS[id];
      const btn = document.createElement('button');
      btn.className = 'tool';
      btn.dataset.tool = id;
      btn.innerHTML = `<span class="swatch" style="background:${mat.color}"></span><span class="tlabel">${mat.label}</span><span class="tkey">${mat.key}</span>`;
      btn.addEventListener('click', () => {
        this.sounds.ensure();
        this.selectTool(id);
      });
      toolBarEl.appendChild(btn);
    }
    for (const [id, label, key] of [
      ['wrecker', 'Wrecking Ball', '8'],
      ['erase', 'Eraser', '9'],
    ]) {
      const btn = document.createElement('button');
      btn.className = 'tool';
      btn.dataset.tool = id;
      btn.innerHTML = `<span class="swatch" style="background:${id === 'wrecker' ? '#3a3f47' : '#e05d5d'}"></span><span class="tlabel">${label}</span><span class="tkey">${key}</span>`;
      btn.addEventListener('click', () => {
        this.sounds.ensure();
        this.selectTool(id);
      });
      toolBarEl.appendChild(btn);
    }
  }

  buildGoalList() {
    goalListEl.innerHTML = '';
    for (const g of GOALS) {
      const li = document.createElement('li');
      li.id = `goal-${g.id}`;
      li.innerHTML = `<span class="gcheck">○</span><span><b>${g.title}</b> — ${g.text}</span>`;
      goalListEl.appendChild(li);
    }
  }

  bindButtons() {
    document.getElementById('btn-run').addEventListener('click', () => this.toggleRun());
    document.getElementById('btn-quake').addEventListener('click', () => this.earthquake());
    document.getElementById('btn-wind').addEventListener('click', () => this.windGust());
    document.getElementById('btn-gravity').addEventListener('click', () => this.toggleGravity());
    document.getElementById('btn-reset').addEventListener('click', () => this.resetDemo());
    document.getElementById('btn-clear').addEventListener('click', () => this.clearPlayerParts());
    document.getElementById('btn-mute').addEventListener('click', (e) => {
      this.sounds.ensure();
      const muted = this.sounds.toggleMute();
      e.currentTarget.textContent = muted ? '🔇 Sound off' : '🔊 Sound on';
    });
  }

  selectTool(id) {
    this.tool = id;
    for (const btn of toolBarEl.querySelectorAll('.tool')) {
      btn.classList.toggle('active', btn.dataset.tool === id);
    }
    const mat = MATERIALS[id];
    hintEl.textContent =
      id === 'wrecker'
        ? 'Drag the wrecking ball, release to smash through structures'
        : id === 'erase'
          ? 'Drag over parts to erase them'
          : mat
            ? `${mat.hint} — drag on the yard, keys 1-7 switch tools`
            : '';
    this.sounds.click();
  }

  toggleRun() {
    this.world.running = !this.world.running;
    document.getElementById('btn-run').textContent = this.world.running ? '⏸ Pause' : '▶ Run';
    pausedEl.style.display = this.world.running ? 'none' : 'block';
    this.updateHud();
  }

  earthquake() {
    this.sounds.ensure();
    for (const p of this.world.particles) {
      if (p.dead || p.fixed) continue;
      p.px -= (Math.random() - 0.5) * 14;
      p.py -= Math.random() * 6;
    }
    this.world.shake = 18;
    this.sounds.boom();
    this.addScore(5, 'Earthquake!');
  }

  windGust() {
    this.sounds.ensure();
    this.world.wind = (Math.random() < 0.5 ? -1 : 1) * 2.2;
    this.addScore(2, 'Wind gust!');
  }

  toggleGravity() {
    this.lowGravity = !this.lowGravity;
    this.world.gravity = this.lowGravity ? WORLD.lowGravity : WORLD.gravity;
    document.getElementById('btn-gravity').textContent = this.lowGravity ? '🌕 Moon gravity' : '🌍 Gravity: normal';
    this.addScore(2, this.lowGravity ? 'Moon gravity!' : 'Normal gravity');
  }

  resetDemo() {
    this.world.clear();
    this.parts = [];
    this.effects = [];
    this.score = 0;
    this.builtCount = 0;
    this.brokenCount = 0;
    this.goalsDone = { bridge: false, tower: false, demolish: false };
    buildDemoYard(this.world, this.parts);
    this.wrecker = this.makeWrecker();
    this.demoTower = this.findDemoTower();
    this.buildGoalList();
    this.updateHud();
  }

  clearPlayerParts() {
    // Removes everything the player added, keeps the demo yard standing.
    const demoIds = new Set(this.demoTower.map((p) => p.id));
    for (const part of this.parts) {
      if (demoIds.has(part.id)) continue;
      for (const p of part.points) this.world.removeParticle(p);
    }
    this.parts = this.parts.filter((p) => demoIds.has(p.id) || !partIsGone(p));
    this.updateHud();
  }

  // --- Play actions ---------------------------------------------------------

  registerBuild(part) {
    this.builtCount++;
    this.addScore(10, '');
    this.updateHud();
  }

  partAt(x, y, radius) {
    let best = null;
    let bestD = radius * radius;
    for (const part of this.parts) {
      const c = partCenter(part);
      const d = (c.x - x) * (c.x - x) + (c.y - y) * (c.y - y);
      if (d < bestD) {
        bestD = d;
        best = part;
      }
    }
    return best;
  }

  eraseAt(x, y) {
    const hit = this.partAt(x, y, 46);
    if (!hit) return;
    for (const p of hit.points) this.world.removeParticle(p);
    this.parts = this.parts.filter((p) => p !== hit);
    this.brokenCount += hit.sticks.length;
    this.spawnDust(x, y, 6);
  }

  detonate(tntPart) {
    const c = partCenter(tntPart);
    this.sounds.boom();
    this.spawnFlash(c.x, c.y);
    this.spawnDust(c.x, c.y, 16);
    for (const p of tntPart.points) this.world.removeParticle(p);
    this.parts = this.parts.filter((p) => p !== tntPart);
    const broken = this.world.explode(c.x, c.y, 200, 30);
    this.brokenCount += broken;
    this.addScore(15 + broken * 2, 'BOOM!');
    this.updateHud();
  }

  pullWrecker(x, y) {
    if (!this.wrecker || !this.wrecker.ball) return;
    this.wreckerHeld = true;
    const b = this.wrecker.ball;
    b.px = b.x;
    b.py = b.y;
    b.x += (x - b.x) * 0.25;
    b.y += (y - b.y) * 0.25;
  }

  releaseWrecker() {
    this.wreckerHeld = false;
  }

  onBreak(x, y, kind) {
    this.brokenCount++;
    this.spawnSplinters(x, y, kind);
    this.sounds.crack();
    this.addScore(2, '');
  }

  onImpact(x, y, strength) {
    this.sounds.thud(strength);
    if (strength > 9) this.spawnDust(x, y, 4);
  }

  // --- Effects ---------------------------------------------------------------

  spawnDust(x, y, n) {
    for (let i = 0; i < n; i++) {
      this.effects.push({
        kind: 'dust',
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 10,
        vx: (Math.random() - 0.5) * 1.4,
        vy: -Math.random() * 1.2,
        size: 4 + Math.random() * 7,
        age: 0,
        maxAge: 500 + Math.random() * 400,
        rot: 0,
        color: '#d6c4a0',
      });
    }
  }

  spawnSplinters(x, y, kind) {
    const mat = MATERIALS[kind] || MATERIALS.wood;
    for (let i = 0; i < 5; i++) {
      this.effects.push({
        kind: 'splinter',
        x,
        y,
        vx: (Math.random() - 0.5) * 4,
        vy: -Math.random() * 3,
        size: 5 + Math.random() * 6,
        age: 0,
        maxAge: 600 + Math.random() * 300,
        rot: Math.random() * Math.PI,
        color: mat.color,
      });
    }
  }

  spawnFlash(x, y) {
    this.effects.push({
      kind: 'flash', x, y, vx: 0, vy: 0, size: 40, age: 0, maxAge: 320, rot: 0, color: '#ffc85a',
    });
  }

  spawnConfetti(x, y) {
    const colors = ['#ffe066', '#ff6b5e', '#6bcBff', '#8aff9e', '#ff9ff3'];
    for (let i = 0; i < 40; i++) {
      this.effects.push({
        kind: 'confetti',
        x: x + (Math.random() - 0.5) * 60,
        y,
        vx: (Math.random() - 0.5) * 3,
        vy: -2 - Math.random() * 3,
        size: 5,
        age: 0,
        maxAge: 1400 + Math.random() * 800,
        rot: Math.random() * Math.PI,
        color: colors[i % colors.length],
      });
    }
  }

  updateEffects(dt) {
    for (const fx of this.effects) {
      fx.age += dt;
      fx.x += fx.vx || 0;
      fx.y += fx.vy || 0;
      if (fx.kind === 'confetti' || fx.kind === 'splinter') {
        fx.vy = (fx.vy || 0) + 0.06;
        fx.rot += 0.08;
      }
    }
    this.effects = this.effects.filter((fx) => fx.age < fx.maxAge);
  }

  // --- Score and goals -------------------------------------------------------

  addScore(n, label) {
    this.score += n;
    if (label) this.showBanner(label, `+${n} points`);
    this.updateHud();
  }

  showBanner(title, text) {
    this.banner = { title, text, at: performance.now() };
  }

  updateGoals(silent) {
    const done = this.goalsDone;
    if (!done.bridge && bridgeSpansGap(this.world)) {
      done.bridge = true;
      this.score += 150;
      if (!silent) {
        this.showBanner('🌉 BRIDGE COMPLETE!', '+150 — the canyon is crossed');
        this.spawnConfetti(660, 480);
        this.sounds.goal();
      }
    }
    if (!done.tower && towerTopHeight(this.world, this.parts) >= WORLD.towerGoalHeight) {
      done.tower = true;
      this.score += 150;
      if (!silent) {
        this.showBanner('⭐ STAR REACHED!', '+150 — your tower touched the star');
        this.spawnConfetti(300, 260);
        this.sounds.goal();
      }
    }
    if (!done.demolish && towerDemolished(this.demoTower)) {
      done.demolish = true;
      this.score += 150;
      if (!silent) {
        this.showBanner('💥 TOWER DEMOLISHED!', '+150 — flat as a pancake');
        this.spawnConfetti(200, 500);
        this.sounds.goal();
      }
    }
    this.updateHud();
  }

  updateHud() {
    scoreEl.textContent = `Score ${this.score}  •  Built ${this.builtCount}  •  Broken ${this.brokenCount}  •  Parts ${this.parts.length}`;
    for (const g of GOALS) {
      const li = document.getElementById(`goal-${g.id}`);
      if (!li) continue;
      const done = this.goalsDone[g.id];
      li.classList.toggle('done', !!done);
      li.querySelector('.gcheck').textContent = done ? '●' : '○';
    }
    const height = Math.round(towerTopHeight(this.world, this.parts));
    statusEl.textContent =
      `Wreckyard: score ${this.score}, tower ${height} px tall, ` +
      `${this.goalsDone.bridge ? 'bridge done' : 'bridge open'}, ` +
      `${this.world.running ? 'running' : 'paused'}.`;
  }
}

const game = new WreckyardGame();
game.start();
