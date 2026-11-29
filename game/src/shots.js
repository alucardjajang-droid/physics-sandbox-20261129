// shots.js — scripted scenes for the screenshots. Each shot builds a fixed
// scene with a seeded random generator, steps the physics a fixed number of
// times, then freezes: the same query always renders the same frame.
// ?shot=1  built parts in motion (cover)
// ?shot=2  a tower mid-collapse after a quake
// ?shot=3  the build toolbar + a beam being placed
// ?shot=4  the finished bridge, a ball crossing, challenge complete

import { mulberry32 } from './physics.js';
import { makeBlock, makeBall, makePlank, makeWheel, makeWheelOn, makeEgg, addPart } from './parts.js';
import { GROUND_Y, EGG_SPOT, buildStarterScene } from './world.js';

function put(game, part) {
  addPart(game.physics, part);
  game.parts.push(part);
  return part;
}

function shotMotion(game, rng) {
  // Crate tower with a beam roof, a half-built bridge over the canyon, balls
  // in the air, a plank tumbling — frozen while everything is still moving.
  put(game, makeBlock(300, GROUND_Y - 31, 52, 0));
  put(game, makeBlock(300, GROUND_Y - 88, 52, 0));
  put(game, makeBlock(300, GROUND_Y - 145, 52, 0));
  put(game, makeBlock(300, GROUND_Y - 202, 52, 0));
  put(game, makeBlock(300, GROUND_Y - 259, 52, 0));
  put(game, makePlank(268, GROUND_Y - 287, 336, GROUND_Y - 287, game.physics));
  put(game, makeBall(520, 180, 20, '#e2574c'));
  put(game, makeBall(660, 120, 16, '#4c9de2'));
  put(game, makeBall(760, 220, 22, '#57b25e'));
  put(game, makeBall(180, 140, 15, '#e2a63d'));
  put(game, makeBall(430, 100, 18, '#9b6dd6'));
  put(game, makePlank(900, 380, 990, 430, game.physics));
  put(game, makePlank(545, GROUND_Y - 8, 815, GROUND_Y - 8, game.physics));
  put(game, makeBall(640, GROUND_Y - 60, 16, '#e2574c'));
  put(game, makeBall(1050, 200, 18, '#e26d9b'));
  const chassis = put(game, makePlank(1025, GROUND_Y - 45, 1095, GROUND_Y - 45, game.physics));
  put(game, makeWheelOn(chassis.particles[0], 20));
  put(game, makeWheelOn(chassis.particles[1], 20));
  put(game, makeEgg(EGG_SPOT.x, EGG_SPOT.y - 14));
  void rng;
  // Edges must exist BEFORE the first step, or the bridge ball falls through
  // the plank it should rest on (dynamicSegments is what makes a ball sit on
  // a plank, and it is empty until rebuildEdges runs).
  game.rebuildEdges();
  game.stepFixed(30);
}

function shotCollapse(game, rng) {
  // A tall tower, settled, then shaken apart — frozen mid-collapse.
  put(game, makeBlock(860, GROUND_Y - 31, 52, 0));
  put(game, makeBlock(860, GROUND_Y - 88, 52, 0));
  put(game, makeBlock(860, GROUND_Y - 145, 52, 0));
  put(game, makeBlock(860, GROUND_Y - 202, 52, 0));
  put(game, makeBlock(860, GROUND_Y - 259, 52, 0));
  put(game, makePlank(826, GROUND_Y - 287, 896, GROUND_Y - 287, game.physics));
  put(game, makeBall(780, GROUND_Y - 300, 18, '#e2574c'));
  put(game, makeBall(950, GROUND_Y - 280, 15, '#4c9de2'));
  put(game, makeBlock(420, GROUND_Y - 31, 52, 0));
  put(game, makeBlock(420, GROUND_Y - 88, 52, 0));
  game.rebuildEdges();
  game.stepFixed(25);
  game.quake(rng);
  game.stepFixed(24);
}

function shotToolbar(game, rng) {
  // The starter yard, plus a ghost beam being dragged across the canyon:
  // the toolbar and the act of building are the subject.
  buildStarterScene(game.physics, game.parts);
  game.ghost = { kind: 'plank', x1: 545, y1: 700, x2: 800, y2: 692 };
  game.ghost.weld = { x: 800, y: 692 };
  void rng;
  game.rebuildEdges();
  game.stepFixed(8);
}

function shotResult(game, rng) {
  // The bridge, finished: ONE beam spanning the whole canyon (the challenge
  // needs a single plank whose ends rest on opposite sides), a ball rolling
  // across it, and the challenge banner lit.
  put(game, makePlank(545, GROUND_Y - 8, 815, GROUND_Y - 8, game.physics));
  put(game, makeBlock(330, GROUND_Y - 31, 52, 0));
  put(game, makeBlock(330, GROUND_Y - 88, 52, 0));
  const ball = put(game, makeBall(620, GROUND_Y - 30, 18, '#e2574c'));
  const bp = ball.particles[0];
  bp.px = bp.x - 5.5; // rolling start to the right
  put(game, makeBall(950, 200, 16, '#4c9de2'));
  put(game, makeEgg(EGG_SPOT.x, EGG_SPOT.y - 14));
  void rng;
  game.rebuildEdges();
  // Step until the ball is mid-bridge (or the cap), so the crossing reads.
  for (let i = 0; i < 300; i++) {
    game.stepFixed(1);
    if (bp.x > 700) break;
  }
  game.checkChallenges();
}

export function runShot(game, n, seed) {
  const rng = mulberry32(seed);
  game.rng = rng;
  game.clearParts(true);
  game.paused = false;
  if (n === 1) shotMotion(game, rng);
  else if (n === 2) shotCollapse(game, rng);
  else if (n === 3) shotToolbar(game, rng);
  else if (n === 4) shotResult(game, rng);
  else shotMotion(game, rng);
  game.updateHud();
}
