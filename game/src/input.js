// Wreckyard input: mouse builds, keyboard switches tools, and the toolbar
// buttons call the same actions. Dragging with a beam tool draws a live
// preview; releasing drops the beam. Dragging with the wrecker tool pulls
// the wrecking ball. Clicking TNT arms it; clicking it again detonates it.
import { MATERIALS, TOOL_ORDER } from './config.js';
import { spawnPart, partCenter } from './parts.js';

export class InputController {
  constructor(game) {
    this.game = game;
    this.mouse = { x: 0, y: 0, down: false, startX: 0, startY: 0 };
    this.dragging = false;
    this.dragTool = null;
    this.eraserDown = false;
  }

  attach(canvas) {
    canvas.addEventListener('pointerdown', (e) => this.onDown(e, canvas));
    canvas.addEventListener('pointermove', (e) => this.onMove(e, canvas));
    window.addEventListener('pointerup', (e) => this.onUp(e, canvas));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => this.onKey(e));
  }

  toWorld(e, canvas) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * 1280,
      y: ((e.clientY - rect.top) / rect.height) * 800,
    };
  }

  onDown(e, canvas) {
    const game = this.game;
    game.sounds.ensure();
    const p = this.toWorld(e, canvas);
    this.mouse.x = p.x;
    this.mouse.y = p.y;
    this.mouse.startX = p.x;
    this.mouse.startY = p.y;
    this.mouse.down = true;
    if (game.tool === 'erase') {
      this.eraserDown = true;
      game.eraseAt(p.x, p.y);
      return;
    }
    if (game.tool === 'wrecker') {
      this.dragging = true;
      this.dragTool = 'wrecker';
      return;
    }
    const mat = MATERIALS[game.tool];
    if (mat && mat.kind === 'tnt') {
      const hit = game.partAt(p.x, p.y, 40);
      if (hit && hit.kind === 'tnt') {
        game.detonate(hit);
        return;
      }
    }
    if (mat && mat.kind === 'beam') {
      this.dragging = true;
      this.dragTool = game.tool;
      return;
    }
    if (mat) {
      const part = spawnPart(game.world, game.tool, p.x, p.y);
      if (part) {
        game.parts.push(part);
        game.registerBuild(part);
        game.sounds.pop();
      }
    }
  }

  onMove(e, canvas) {
    const p = this.toWorld(e, canvas);
    this.mouse.x = p.x;
    this.mouse.y = p.y;
    if (this.eraserDown) {
      this.game.eraseAt(p.x, p.y);
      return;
    }
    if (this.dragTool === 'wrecker') {
      this.game.pullWrecker(p.x, p.y);
    }
  }

  onUp(e, canvas) {
    const game = this.game;
    const p = this.toWorld(e, canvas);
    this.mouse.down = false;
    this.eraserDown = false;
    if (this.dragTool && this.dragTool !== 'wrecker') {
      const len = Math.hypot(p.x - this.mouse.startX, p.y - this.mouse.startY);
      if (len >= 24) {
        const part = spawnPart(game.world, this.dragTool, this.mouse.startX, this.mouse.startY, p.x, p.y);
        if (part) {
          game.parts.push(part);
          game.registerBuild(part);
          game.sounds.pop();
        }
      }
    }
    this.dragging = false;
    this.dragTool = null;
    game.releaseWrecker();
  }

  onKey(e) {
    const game = this.game;
    if (e.repeat) return;
    const k = e.key.toLowerCase();
    for (const id of TOOL_ORDER) {
      if (MATERIALS[id].key === k || MATERIALS[id].key === e.key) {
        game.selectTool(id);
        return;
      }
    }
    if (k === '8' || k === 'w') game.selectTool('wrecker');
    else if (k === '9' || k === 'x') game.selectTool('erase');
    else if (k === ' ') {
      e.preventDefault();
      game.toggleRun();
    } else if (k === 'e') game.earthquake();
    else if (k === 'g') game.toggleGravity();
    else if (k === 'r') game.resetDemo();
    else if (k === 'c') game.clearPlayerParts();
  }
}
