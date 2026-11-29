// world.js — the yard itself: static ground, the canyon, the launch ramp, the
// basket, the egg pedestal, and the three challenges the player can earn stars for.

import { makeBlock, makeBall, makePlank, makeWheel, makeWheelOn, makeEgg, addPart } from './parts.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
export const GROUND_Y = 740;
export const GAP_LEFT = 580;
export const GAP_RIGHT = 780;
export const CANYON_FLOOR = 800; // canyon bottom is the canvas bottom edge

export function buildTerrain(physics) {
  // Left plateau, right plateau, canyon walls and floor, side walls.
  physics.addSegment(0, GROUND_Y, GAP_LEFT, GROUND_Y, 0.6);
  physics.addSegment(GAP_RIGHT, GROUND_Y, VIEW_W, GROUND_Y, 0.6);
  physics.addSegment(GAP_LEFT, GROUND_Y, GAP_LEFT, CANYON_FLOOR, 0.4);
  physics.addSegment(GAP_RIGHT, GROUND_Y, GAP_RIGHT, CANYON_FLOOR, 0.4);
  physics.addSegment(GAP_LEFT, CANYON_FLOOR, GAP_RIGHT, CANYON_FLOOR, 0.6);
  physics.addSegment(0, 0, 0, VIEW_H, 0.3);
  physics.addSegment(VIEW_W, 0, VIEW_W, VIEW_H, 0.3);
  // Launch ramp on the right plateau.
  physics.addSegment(980, GROUND_Y, 1120, GROUND_Y - 120, 0.15);
  physics.addSegment(1120, GROUND_Y - 120, 1180, GROUND_Y - 120, 0.4);
  // Basket: a U-shaped cup on the right plateau (floor + two lips).
  physics.addSegment(1050, GROUND_Y - 46, 1050, GROUND_Y, 0.4);
  physics.addSegment(1130, GROUND_Y - 46, 1130, GROUND_Y, 0.4);
  physics.addSegment(1050, GROUND_Y - 46, 1130, GROUND_Y - 46, 0.4);
}

// The basket's scoring zone (a ball centre inside counts).
export const BASKET_ZONE = { x: 1062, y: GROUND_Y - 90, w: 56, h: 44 };
// The egg pedestal top.
export const EGG_SPOT = { x: 210, y: GROUND_Y - 26 };

export function buildPedestal(physics) {
  physics.addSegment(EGG_SPOT.x - 26, GROUND_Y - 26, EGG_SPOT.x + 26, GROUND_Y - 26, 0.5);
  physics.addSegment(EGG_SPOT.x - 26, GROUND_Y - 26, EGG_SPOT.x - 26, GROUND_Y, 0.4);
  physics.addSegment(EGG_SPOT.x + 26, GROUND_Y - 26, EGG_SPOT.x + 26, GROUND_Y, 0.4);
}

// --- challenges ------------------------------------------------------------

// 1. Bridge the Gap: one beam whose ends rest on opposite sides of the canyon.
export function bridgeComplete(parts) {
  for (const part of parts) {
    if (part.kind !== 'plank' || part.particles.length < 2) continue;
    const [a, b] = part.particles;
    const left = a.x < GAP_LEFT - 4 && b.x > GAP_RIGHT + 4;
    const right = b.x < GAP_LEFT - 4 && a.x > GAP_RIGHT + 4;
    if (!left && !right) continue;
    const nearTop = (p) => p.y < GROUND_Y + 12 && p.y > GROUND_Y - 90;
    if (nearTop(a) && nearTop(b)) return true;
  }
  return false;
}

// 2. Egg Guard: the egg is still whole on (or near) its pedestal.
export function eggSafe(parts) {
  const egg = parts.find((p) => p.kind === 'egg');
  if (!egg || egg.broken) return false;
  const p = egg.particles[0];
  return Math.hypot(p.x - EGG_SPOT.x, p.y - EGG_SPOT.y) < 46;
}

// 3. Into the Basket: any ball's centre inside the basket zone.
export function basketScored(parts) {
  for (const part of parts) {
    if (part.kind !== 'ball' && part.kind !== 'wheel') continue;
    const p = part.particles[0];
    if (p.x > BASKET_ZONE.x && p.x < BASKET_ZONE.x + BASKET_ZONE.w &&
        p.y > BASKET_ZONE.y && p.y < BASKET_ZONE.y + BASKET_ZONE.h) return true;
  }
  return false;
}

// --- starter scene ----------------------------------------------------------
// A lively yard on first load: a crate tower, a beam bridge starter, a couple
// of balls, a wheeled cart on the ramp and the egg on its pedestal.
export function buildStarterScene(physics, parts) {
  const put = (part) => { addPart(physics, part); parts.push(part); return part; };
  // Crates at exact rest spacing (57px centres, bottom crate centre 31px
  // above the ground so its bottom particles rest exactly 5px — one radius —
  // above the ground line) so the opening yard stands still instead of
  // landing, wobbling and toppling on its own. The beam is a ramp from the
  // tower top down to the lone crate, welded at both ends.
  put(makeBlock(330, GROUND_Y - 31, 52, 0));
  put(makeBlock(330, GROUND_Y - 88, 52, 0));
  put(makeBlock(330, GROUND_Y - 145, 52, 0));
  put(makeBlock(430, GROUND_Y - 31, 52, 0));
  put(makePlank(300, GROUND_Y - 173, 432, GROUND_Y - 59, physics));
  put(makeBall(700, 300, 20, '#e2574c'));
  put(makeBall(880, 200, 16, '#4c9de2'));
  put(makeBall(120, 260, 22, '#57b25e'));
  const chassis = put(makePlank(1025, GROUND_Y - 45, 1095, GROUND_Y - 45, physics));
  put(makeWheelOn(chassis.particles[0], 20));
  put(makeWheelOn(chassis.particles[1], 20));
  put(makeEgg(EGG_SPOT.x, EGG_SPOT.y - 14));
}
