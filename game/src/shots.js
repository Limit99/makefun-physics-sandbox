// Wreckyard screenshot presets: ?shot=cover|build|collapse|flight stages a
// busy scene and fast-forwards the physics so a screenshot taken seconds
// after load already shows parts in motion. The same scenes are reachable
// by playing: the cover is the demo yard with the bridge finished and the
// cart launched, collapse is a TNT blast at the tower base, and flight
// launches the cart under moon gravity so its arc lasts for the shot.
import { WORLD } from './config.js';
import { buildCoverScene, buildCollapseScene, buildFlightScene, buildDemoYard } from './levels.js';

export function applyShotPreset(game, shot) {
  const world = game.world;
  world.clear();
  game.parts = [];
  game.effects = [];
  game.score = 0;
  game.goalsDone = { bridge: false, tower: false, demolish: false };
  let steps = 70;
  if (shot === 'cover') {
    buildCoverScene(world, game.parts);
    steps = 85;
  } else if (shot === 'collapse') {
    buildCollapseScene(world, game.parts);
    steps = 55;
  } else if (shot === 'flight') {
    buildFlightScene(world, game.parts);
    world.gravity = WORLD.lowGravity;
    game.lowGravity = true;
    steps = 40;
  } else if (shot === 'build') {
    buildDemoYard(world, game.parts);
    steps = 45;
  } else {
    buildDemoYard(world, game.parts);
    steps = 30;
  }
  game.wrecker = game.makeWrecker();
  game.demoTower = game.findDemoTower();
  // Fast-forward so the still frame catches motion, not the setup pose.
  const wasRunning = world.running;
  world.running = true;
  for (let i = 0; i < steps; i++) world.step();
  world.running = wasRunning;
  game.updateGoals(true);
}

export function shotFromQuery() {
  try {
    const q = new URLSearchParams(window.location.search);
    return q.get('shot') || '';
  } catch {
    return '';
  }
}
