// main.js — boots Tumble Yard: the game state, the fixed-step loop, scoring,
// challenges, quake, dust, tiny WebAudio blips, and the scripted screenshot mode.

import { Physics } from './physics.js';
import { buildTerrain, buildPedestal, buildStarterScene, bridgeComplete, eggSafe, basketScored } from './world.js';
import { drawGame } from './render.js';
import { createInput } from './input.js';
import { runShot } from './shots.js';
import { edgesFor } from './parts.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const FIXED_DT = 1 / 60;

const game = {
  physics: new Physics(),
  parts: [],
  dust: [],
  ghost: null,
  score: 0,
  stars: { bridge: false, egg: false, basket: false },
  paused: false,
  helpOpen: false,
  shake: 0,
  rng: Math.random,
  time: 0,
  quakeAt: -1, // seconds since the last quake (egg challenge window)
  muted: false,
};

// --- audio: tiny synthesized blips, no files --------------------------------
let audioCtx = null;
function blip(freq, dur, vol, type = 'sine') {
  if (game.muted) return;
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, audioCtx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
    o.connect(g).connect(audioCtx.destination);
    o.start(); o.stop(audioCtx.currentTime + dur);
  } catch { /* audio is a garnish; never break the game */ }
}

// --- scoring + challenges ----------------------------------------------------
function starCount() {
  return (game.stars.bridge ? 1 : 0) + (game.stars.egg ? 1 : 0) + (game.stars.basket ? 1 : 0);
}

function showBanner(text) {
  const el = document.getElementById('banner');
  el.textContent = text;
  el.classList.remove('hidden');
  window.clearTimeout(showBanner.timer);
  showBanner.timer = window.setTimeout(() => el.classList.add('hidden'), 4000);
}

function awardStar(key, text) {
  if (game.stars[key]) return;
  game.stars[key] = true;
  game.score += 100;
  showBanner(text);
  blip(880, 0.18, 0.12);
  window.setTimeout(() => blip(1320, 0.22, 0.1), 120);
}

game.checkChallenges = function () {
  if (bridgeComplete(game.parts)) awardStar('bridge', '★ BRIDGE COMPLETE! +100');
  if (basketScored(game.parts)) awardStar('basket', '★ INTO THE BASKET! +100');
  // Egg Guard: the egg must survive 4 seconds after a quake.
  if (game.quakeAt >= 0 && game.time - game.quakeAt > 4 && eggSafe(game.parts)) {
    awardStar('egg', '★ EGG GUARD! +100');
    game.quakeAt = -1;
  }
};

game.updateHud = function () {
  document.getElementById('score').textContent = game.score;
  document.getElementById('part-count').textContent = game.parts.length;
  document.getElementById('stars').textContent =
    (game.stars.bridge ? '★' : '☆') + (game.stars.egg ? '★' : '☆') + (game.stars.basket ? '★' : '☆');
  const set = (id, done) => document.getElementById(id).classList.toggle('done', done);
  set('ch-bridge', game.stars.bridge);
  set('ch-egg', game.stars.egg);
  set('ch-basket', game.stars.basket);
  document.querySelectorAll('#challenges .mark').forEach((el, i) => {
    el.textContent = [game.stars.bridge, game.stars.egg, game.stars.basket][i] ? '★' : '○';
  });
};

// --- actions -----------------------------------------------------------------
// Rebuild the solid-edge list the physics collides particles against.
// Called after every change to the parts list.
game.rebuildEdges = function () {
  const segs = [];
  for (const part of game.parts) {
    for (const [a, b] of edgesFor(part)) segs.push({ a, b, part, friction: 0.5 });
  }
  game.physics.dynamicSegments = segs;
};

game.onPlace = function (part) {
  game.score += 10;
  blip(520, 0.07, 0.08, 'triangle');
  game.rebuildEdges();
  game.updateHud();
};

game.onErase = function () {
  blip(220, 0.08, 0.08, 'triangle');
  game.rebuildEdges();
  game.updateHud();
};

game.quake = function (rng) {
  const rand = rng || Math.random;
  game.shake = 1;
  game.quakeAt = game.time;
  for (const p of game.physics.particles) {
    if (p.pinned) continue;
    const kick = (rand() - 0.5) * 7;
    p.px -= kick; // horizontal jolt
    p.py -= rand() * 2;
  }
  blip(90, 0.4, 0.16, 'sawtooth');
};

game.togglePause = function () {
  game.paused = !game.paused;
  document.getElementById('btn-pause').textContent = game.paused ? 'Resume' : 'Pause';
};

game.toggleGravity = function () {
  game.physics.gravityOn = !game.physics.gravityOn;
  document.getElementById('btn-gravity').textContent =
    'Gravity: ' + (game.physics.gravityOn ? 'On' : 'Off');
};

game.clearParts = function (silent) {
  game.physics.particles = [];
  game.physics.constraints = [];
  game.parts = [];
  game.dust = [];
  game.ghost = null;
  game.stars = { bridge: false, egg: false, basket: false };
  game.quakeAt = -1;
  game.rebuildEdges();
  if (!silent) game.updateHud();
};

game.resetScene = function () {
  game.clearParts(true);
  buildStarterScene(game.physics, game.parts);
  game.updateHud();
};

game.showHelp = function (open) {
  game.helpOpen = open;
  document.getElementById('help').classList.toggle('hidden', !open);
};

// --- fixed-step simulation ----------------------------------------------------
function spawnDust(p, strength) {
  const n = Math.min(6, 1 + Math.floor(strength / 3));
  for (let i = 0; i < n; i++) {
    game.dust.push({
      x: p.x + (game.rng() - 0.5) * 14,
      y: p.y + (game.rng() - 0.5) * 8,
      size: 3 + game.rng() * 5,
      life: 0.5 + game.rng() * 0.4,
      maxLife: 0.9,
    });
  }
  if (game.dust.length > 120) game.dust.splice(0, game.dust.length - 120);
}

game.stepFixed = function (steps = 1) {
  for (let s = 0; s < steps; s++) {
    game.physics.step(FIXED_DT);
    game.time += FIXED_DT;
    // Egg damage, wheel spin, dust on hard hits.
    for (const part of game.parts) {
      let maxSpeed = 0;
      for (const p of part.particles) {
        if (p.impact > 6) spawnDust(p, p.impact);
        const sp = Math.hypot(p.x - p.px, p.y - p.py);
        if (sp > maxSpeed) maxSpeed = sp;
        if (part.kind === 'egg' && !part.broken) {
          if (p.impact > 7) {
            part.broken = true;
            spawnDust(p, 8);
            blip(160, 0.25, 0.14, 'square');
          } else if (p.impact > 4) {
            part.cracked = true;
          }
        }
      }
      if (part.kind === 'wheel') {
        const p = part.particles[0];
        part.spin += (p.x - p.px) / Math.max(8, part.radius);
      }
      // Sleep: a part that has barely moved for a third of a second freezes,
      // so a settled stack cannot walk itself over. Any real push — a quake,
      // a falling ball, a grab, a welded neighbour moving — wakes it, because
      // the push gives its particles speed again.
      if (maxSpeed < 0.3) {
        part.sleep = (part.sleep || 0) + 1;
        if (part.sleep >= 8) {
          for (const p of part.particles) { p.px = p.x; p.py = p.y; }
        }
      } else {
        part.sleep = 0;
      }
    }
    for (const d of game.dust) d.life -= FIXED_DT;
    game.dust = game.dust.filter((d) => d.life > 0);
    if (game.shake > 0) game.shake = Math.max(0, game.shake - FIXED_DT * 2.2);
  }
};

// --- boot ----------------------------------------------------------------------
buildTerrain(game.physics);
buildPedestal(game.physics);
buildStarterScene(game.physics, game.parts);
game.rebuildEdges();
game.updateHud();
const input = createInput(game, canvas);
void input;

const params = new URLSearchParams(location.search);
const shotNum = parseInt(params.get('shot') || '0', 10);
if (shotNum > 0) {
  // Scripted screenshot mode: hide the side panel so the game fills the
  // frame, build the scene, freeze it, signal readiness.
  document.body.classList.add('shot');
  const seed = parseInt(params.get('seed') || '7', 10);
  runShot(game, shotNum, seed);
  drawGame(ctx, game, 12.0);
  window.__shotReady = true;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (!game.paused) {
      acc += elapsed;
      let n = 0;
      while (acc >= FIXED_DT && n < 5) {
        game.stepFixed(1);
        acc -= FIXED_DT;
        n++;
      }
      // Grab tool: pull the held particle toward the mouse.
      if (input.grabbed) {
        const p = input.grabbed;
        p.x += (input.mouse.x - p.x) * 0.35;
        p.y += (input.mouse.y - p.y) * 0.35;
        p.px = p.x; p.py = p.y;
      }
      game.checkChallenges();
      game.updateHud();
    }
    drawGame(ctx, game, now / 1000);
  }
  requestAnimationFrame(frame);
}
