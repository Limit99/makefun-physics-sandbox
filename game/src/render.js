// Wreckyard renderer: one canvas, dusk construction-yard look. The sky,
// crane and clouds are painted every frame from code (no image files), then
// the ground, the canyon gap, every part by material, the drag preview, the
// wrecking ball chain, particles (dust, splinters, confetti) and the goal
// banner. The DOM toolbar and HUD sit above the canvas.
import { MATERIALS, WORLD } from './config.js';
import { partCenter } from './parts.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.clouds = [
      { x: 120, y: 90, s: 1.2, v: 0.12 },
      { x: 520, y: 60, s: 0.9, v: 0.08 },
      { x: 900, y: 120, s: 1.4, v: 0.1 },
      { x: 1150, y: 70, s: 0.8, v: 0.14 },
    ];
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = WORLD.width * dpr;
    this.canvas.height = WORLD.height * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  draw(game, time) {
    const ctx = this.ctx;
    const shakeX = game.world.shake ? (Math.random() - 0.5) * game.world.shake : 0;
    const shakeY = game.world.shake ? (Math.random() - 0.5) * game.world.shake : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);
    this.drawSky(ctx, time);
    this.drawCrane(ctx);
    this.drawGround(ctx);
    this.drawStar(ctx, time);
    this.drawParts(ctx, game);
    this.drawWrecker(ctx, game);
    this.drawParticles(ctx, game);
    this.drawPreview(ctx, game);
    ctx.restore();
    this.drawBanner(ctx, game, time);
  }

  drawSky(ctx, time) {
    const sky = ctx.createLinearGradient(0, 0, 0, WORLD.groundY);
    sky.addColorStop(0, '#2b3a67');
    sky.addColorStop(0.55, '#e8836b');
    sky.addColorStop(0.8, '#f7b267');
    sky.addColorStop(1, '#f7c873');
    ctx.fillStyle = sky;
    ctx.fillRect(-20, -20, WORLD.width + 40, WORLD.groundY + 20);
    // Low sun with a warm halo.
    const sx = 1050;
    const sy = 150;
    const halo = ctx.createRadialGradient(sx, sy, 10, sx, sy, 130);
    halo.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
    halo.addColorStop(1, 'rgba(255, 236, 170, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sx - 140, sy - 140, 280, 280);
    ctx.fillStyle = '#ffdf8a';
    ctx.beginPath();
    ctx.arc(sx, sy, 44, 0, Math.PI * 2);
    ctx.fill();
    // Drifting clouds.
    ctx.fillStyle = 'rgba(255, 244, 230, 0.85)';
    for (const c of this.clouds) {
      const x = ((c.x + time * c.v) % (WORLD.width + 260)) - 130;
      ctx.beginPath();
      ctx.ellipse(x, c.y, 62 * c.s, 20 * c.s, 0, 0, Math.PI * 2);
      ctx.ellipse(x + 40 * c.s, c.y + 6, 44 * c.s, 16 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawCrane(ctx) {
    // A distant tower crane silhouette, drawn, never an image.
    ctx.strokeStyle = 'rgba(43, 42, 60, 0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(1180, WORLD.groundY);
    ctx.lineTo(1180, 210);
    ctx.moveTo(1180, 210);
    ctx.lineTo(1000, 210);
    ctx.moveTo(1180, 210);
    ctx.lineTo(1260, 210);
    ctx.moveTo(1180, 210);
    ctx.lineTo(1180, 150);
    ctx.moveTo(1140, 210);
    ctx.lineTo(1180, 150);
    ctx.lineTo(1220, 210);
    ctx.stroke();
    ctx.fillStyle = 'rgba(43, 42, 60, 0.55)';
    ctx.fillRect(1246, 300, 22, 30);
    ctx.strokeStyle = 'rgba(43, 42, 60, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(1257, 330);
    ctx.lineTo(1257, 430);
    ctx.stroke();
    // Far skyline blocks.
    ctx.fillStyle = 'rgba(52, 48, 74, 0.5)';
    ctx.fillRect(40, 560, 90, 140);
    ctx.fillRect(150, 600, 60, 100);
    ctx.fillRect(820, 580, 70, 120);
  }

  drawGround(ctx) {
    // Left and right ground slabs with the canyon gap between them.
    ctx.fillStyle = '#5d4630';
    ctx.fillRect(-20, WORLD.groundY, WORLD.gapX0 + 20, WORLD.height - WORLD.groundY + 20);
    ctx.fillRect(WORLD.gapX1, WORLD.groundY, WORLD.width - WORLD.gapX1 + 20, WORLD.height - WORLD.groundY + 20);
    ctx.fillStyle = '#7fae5a';
    ctx.fillRect(-20, WORLD.groundY - 6, WORLD.gapX0 + 20, 12);
    ctx.fillRect(WORLD.gapX1, WORLD.groundY - 6, WORLD.width - WORLD.gapX1 + 20, 12);
    // Dirt speckles and canyon walls.
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (let i = 0; i < 40; i++) {
      const x = (i * 137) % WORLD.width;
      if (x > WORLD.gapX0 - 10 && x < WORLD.gapX1 + 10) continue;
      ctx.fillRect(x, WORLD.groundY + 24 + ((i * 53) % 60), 8, 4);
    }
    ctx.fillStyle = '#3f2f20';
    ctx.fillRect(WORLD.gapX0 - 4, WORLD.groundY, 8, 100);
    ctx.fillRect(WORLD.gapX1 - 4, WORLD.groundY, 8, 100);
    // Canyon warning stripes.
    ctx.fillStyle = '#f2c14e';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(WORLD.gapX0 - 30 + i * 8, WORLD.groundY - 6, 4, 12);
      ctx.fillRect(WORLD.gapX1 + 26 - i * 8, WORLD.groundY - 6, 4, 12);
    }
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CANYON — BRIDGE IT!', (WORLD.gapX0 + WORLD.gapX1) / 2, WORLD.groundY + 46);
  }

  drawStar(ctx, time) {
    // The tower goal: a star floating where a tall tower must reach.
    const x = 300;
    const y = WORLD.starY;
    const pulse = 1 + Math.sin(time / 350) * 0.12;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffe066';
    ctx.strokeStyle = '#c98f1b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 26 : 11;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = '#fff3d6';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('REACH THE STAR', x, y - 38);
  }

  drawParts(ctx, game) {
    for (const part of game.parts) {
      if (!part.points.length) continue;
      const mat = MATERIALS[part.material] || MATERIALS.wood;
      if (part.kind === 'beam') this.drawBeam(ctx, part, mat);
      else if (part.kind === 'ball' || part.kind === 'wheel') this.drawBall(ctx, part, mat);
      else this.drawBox(ctx, part, mat);
    }
  }

  drawBeam(ctx, part, mat) {
    const a = part.points[0];
    const b = part.points[1];
    if (a.dead || b.dead) return;
    const w = mat.width;
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = w + 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.strokeStyle = mat.color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    // Grain lines along the beam.
    ctx.strokeStyle = mat.light;
    ctx.lineWidth = 1.5;
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (-dy / len) * (w / 4);
    const ny = (dx / len) * (w / 4);
    ctx.beginPath();
    ctx.moveTo(a.x + nx, a.y + ny);
    ctx.lineTo(b.x + nx, b.y + ny);
    ctx.stroke();
    // Bolts at both ends.
    ctx.fillStyle = mat.dark;
    ctx.beginPath();
    ctx.arc(a.x, a.y, 3.5, 0, Math.PI * 2);
    ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBox(ctx, part, mat) {
    const pts = part.points.filter((p) => !p.dead);
    if (pts.length < 3) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = mat.color;
    ctx.fill();
    ctx.strokeStyle = mat.dark;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Material texture: brick courses, stone speckle, TNT fuse label.
    // A box that lost a corner particle has fewer than 4 live points, so
    // textures that need all four corners wait for a whole box.
    const c = partCenter(part);
    if (pts.length < 4) return;
    if (part.material === 'brick') {
      ctx.strokeStyle = mat.dark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, (pts[0].y + pts[3].y) / 2);
      ctx.lineTo(pts[1].x, (pts[1].y + pts[2].y) / 2);
      ctx.moveTo((pts[0].x + pts[1].x) / 2, pts[0].y);
      ctx.lineTo((pts[3].x + pts[2].x) / 2, pts[3].y);
      ctx.stroke();
    } else if (part.material === 'stone') {
      ctx.fillStyle = mat.dark;
      ctx.beginPath();
      ctx.arc(c.x - 12, c.y - 6, 3, 0, Math.PI * 2);
      ctx.arc(c.x + 14, c.y + 8, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (part.kind === 'tnt') {
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('TNT', c.x, c.y + 5);
      const spark = (performance.now() / 90) % 2 < 1;
      ctx.fillStyle = spark ? '#ffd94d' : '#ff7a3c';
      ctx.beginPath();
      ctx.arc(c.x, c.y - 24, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawBall(ctx, part, mat) {
    const p = part.points[0];
    if (!p || p.dead) return;
    const r = p.r;
    const grad = ctx.createRadialGradient(p.x - r * 0.35, p.y - r * 0.4, r * 0.2, p.x, p.y, r);
    grad.addColorStop(0, mat.light);
    grad.addColorStop(1, mat.dark);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (part.kind === 'wheel') {
      part.angle = (part.angle || 0) + (p.x - p.px) / r;
      ctx.strokeStyle = '#d7dde6';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = part.angle + (i * Math.PI * 2) / 3;
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + Math.cos(a) * (r - 3), p.y + Math.sin(a) * (r - 3));
      }
      ctx.stroke();
      ctx.fillStyle = '#d7dde6';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.beginPath();
      ctx.arc(p.x - r * 0.35, p.y - r * 0.4, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  drawWrecker(ctx, game) {
    const w = game.wrecker;
    if (!w || !w.ball || w.ball.dead) return;
    ctx.strokeStyle = '#2c2f36';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(w.pivot.x, w.pivot.y);
    ctx.lineTo(w.ball.x, w.ball.y);
    ctx.stroke();
    // Crane jib the chain hangs from.
    ctx.strokeStyle = 'rgba(43, 42, 60, 0.8)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(w.pivot.x - 130, w.pivot.y - 8);
    ctx.lineTo(w.pivot.x + 40, w.pivot.y - 8);
    ctx.stroke();
    const grad = ctx.createRadialGradient(w.ball.x - 10, w.ball.y - 12, 6, w.ball.x, w.ball.y, 32);
    grad.addColorStop(0, '#8b93a3');
    grad.addColorStop(1, '#2c2f36');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(w.ball.x, w.ball.y, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#17191d';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f2c14e';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('DRAG ME', w.pivot.x, w.pivot.y - 22);
  }

  drawParticles(ctx, game) {
    for (const fx of game.effects) {
      const life = 1 - fx.age / fx.maxAge;
      if (life <= 0) continue;
      if (fx.kind === 'dust') {
        ctx.fillStyle = `rgba(214, 196, 160, ${0.55 * life})`;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.size * (1 + (1 - life) * 1.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === 'splinter') {
        ctx.save();
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.rot);
        ctx.fillStyle = fx.color;
        ctx.fillRect(-fx.size, -2, fx.size * 2, 4);
        ctx.restore();
      } else if (fx.kind === 'confetti') {
        ctx.save();
        ctx.translate(fx.x, fx.y);
        ctx.rotate(fx.rot);
        ctx.fillStyle = fx.color;
        ctx.fillRect(-4, -2, 8, 4);
        ctx.restore();
      } else if (fx.kind === 'flash') {
        ctx.fillStyle = `rgba(255, 200, 90, ${0.8 * life})`;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.size * (1 + (1 - life) * 2.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawPreview(ctx, game) {
    const input = game.input;
    if (!input || !input.dragging || !input.dragTool || input.dragTool === 'wrecker') return;
    const mat = MATERIALS[input.dragTool];
    if (!mat) return;
    const x0 = input.mouse.startX;
    const y0 = input.mouse.startY;
    const x1 = input.mouse.x;
    const y1 = input.mouse.y;
    const len = Math.hypot(x1 - x0, y1 - y0);
    ctx.save();
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = mat.color;
    ctx.lineWidth = mat.width;
    ctx.lineCap = 'round';
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.stroke();
    ctx.restore();
    if (len >= 24) {
      ctx.fillStyle = '#fff3d6';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.round(len)} px — release to place`, (x0 + x1) / 2, (y0 + y1) / 2 - 16);
    }
    // Ghost cursor ring for click tools.
    if (game.tool !== 'erase' && MATERIALS[game.tool] && MATERIALS[game.tool].kind !== 'beam') {
      ctx.strokeStyle = 'rgba(255,255,255,0.8)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(input.mouse.x, input.mouse.y, 26, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawBanner(ctx, game, time) {
    if (!game.banner) return;
    const age = time - game.banner.at;
    if (age > 2600) {
      game.banner = null;
      return;
    }
    const alpha = age < 200 ? age / 200 : age > 2100 ? (2600 - age) / 500 : 1;
    ctx.save();
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = 'rgba(24, 22, 38, 0.88)';
    const w = 520;
    const h = 64;
    const x = (WORLD.width - w) / 2;
    const y = 96;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(game.banner.title, WORLD.width / 2, y + 30);
    ctx.fillStyle = '#fff3d6';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(game.banner.text, WORLD.width / 2, y + 52);
    ctx.restore();
  }
}
