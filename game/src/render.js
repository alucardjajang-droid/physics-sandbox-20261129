// render.js — everything the player sees: sky, yard, parts with material texture,
// dust and impact effects, the ghost preview while placing, and the in-world signs.

import { VIEW_W, VIEW_H, GROUND_Y, GAP_LEFT, GAP_RIGHT, BASKET_ZONE, EGG_SPOT } from './world.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBackground(ctx, time, shake) {
  const w = VIEW_W, h = VIEW_H;
  // Sky.
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#6fb1de');
  sky.addColorStop(0.55, '#a8d0e8');
  sky.addColorStop(1, '#f6d9a0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // Sun.
  ctx.fillStyle = '#ffdf6b';
  ctx.beginPath(); ctx.arc(1120, 110, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255, 223, 107, 0.35)';
  ctx.beginPath(); ctx.arc(1120, 110, 66, 0, Math.PI * 2); ctx.fill();
  // Clouds drift slowly.
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 4; i++) {
    const cx = ((i * 340 + time * 6) % (w + 240)) - 120;
    const cy = 70 + i * 46;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 62, 20, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 34, cy + 6, 44, 16, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 38, cy + 8, 40, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Distant hills.
  ctx.fillStyle = '#7fae7d';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  for (let x = 0; x <= w; x += 16) {
    ctx.lineTo(x, GROUND_Y - 60 - Math.sin(x * 0.006 + 1.2) * 42 - Math.sin(x * 0.013) * 18);
  }
  ctx.lineTo(w, GROUND_Y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6a9a68';
  ctx.beginPath();
  ctx.moveTo(0, GROUND_Y);
  for (let x = 0; x <= w; x += 16) {
    ctx.lineTo(x, GROUND_Y - 26 - Math.sin(x * 0.009 + 4.0) * 22);
  }
  ctx.lineTo(w, GROUND_Y); ctx.closePath(); ctx.fill();
  void shake;
}

export function drawTerrain(ctx) {
  const w = VIEW_W, h = VIEW_H;
  // Canyon: darker earth below the gap.
  ctx.fillStyle = '#5d4126';
  ctx.fillRect(GAP_LEFT, GROUND_Y, GAP_RIGHT - GAP_LEFT, h - GROUND_Y);
  ctx.fillStyle = '#4a331d';
  ctx.fillRect(GAP_LEFT, GROUND_Y, 10, h - GROUND_Y);
  ctx.fillRect(GAP_RIGHT - 10, GROUND_Y, 10, h - GROUND_Y);
  // Ground slabs.
  ctx.fillStyle = '#8a5f36';
  ctx.fillRect(0, GROUND_Y, GAP_LEFT, h - GROUND_Y);
  ctx.fillRect(GAP_RIGHT, GROUND_Y, w - GAP_RIGHT, h - GROUND_Y);
  ctx.fillStyle = '#6e4a28';
  for (let x = 20; x < w; x += 64) {
    if (x > GAP_LEFT - 30 && x < GAP_RIGHT) continue;
    ctx.fillRect(x, GROUND_Y + 22, 34, 5);
  }
  // Grass strip.
  ctx.fillStyle = '#57a047';
  ctx.fillRect(0, GROUND_Y - 6, GAP_LEFT, 8);
  ctx.fillRect(GAP_RIGHT, GROUND_Y - 6, w - GAP_RIGHT, 8);
  ctx.fillStyle = '#3f7d33';
  for (let x = 8; x < w; x += 26) {
    if (x > GAP_LEFT - 8 && x < GAP_RIGHT + 8) continue;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y - 6); ctx.lineTo(x + 4, GROUND_Y - 16); ctx.lineTo(x + 8, GROUND_Y - 6);
    ctx.closePath(); ctx.fill();
  }
  // Launch ramp (wood).
  ctx.strokeStyle = '#a8763e';
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(980, GROUND_Y); ctx.lineTo(1120, GROUND_Y - 120); ctx.stroke();
  ctx.strokeStyle = '#7a5a28';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(1000, GROUND_Y - 8); ctx.lineTo(1000, GROUND_Y + 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(1060, GROUND_Y - 52); ctx.lineTo(1060, GROUND_Y - 40); ctx.stroke();
  // Basket cup.
  ctx.strokeStyle = '#c94f43';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(1050, GROUND_Y - 46); ctx.lineTo(1050, GROUND_Y);
  ctx.lineTo(1130, GROUND_Y); ctx.lineTo(1130, GROUND_Y - 46);
  ctx.stroke();
  ctx.strokeStyle = '#8f2f26';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(1050, GROUND_Y - 46); ctx.lineTo(1130, GROUND_Y - 46); ctx.stroke();
  // Egg pedestal.
  ctx.fillStyle = '#9aa5ad';
  ctx.fillRect(EGG_SPOT.x - 26, GROUND_Y - 26, 52, 26);
  ctx.fillStyle = '#7d8891';
  ctx.fillRect(EGG_SPOT.x - 26, GROUND_Y - 26, 52, 5);
  // Signs.
  drawSign(ctx, (GAP_LEFT + GAP_RIGHT) / 2, GROUND_Y + 34, 'GAP');
  drawSign(ctx, 1090, GROUND_Y - 96, 'BASKET');
  drawSign(ctx, EGG_SPOT.x, GROUND_Y - 62, 'EGG');
}

function drawSign(ctx, x, y, text) {
  ctx.font = '800 13px "Trebuchet MS", sans-serif';
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = 'rgba(20, 30, 40, 0.75)';
  roundRect(ctx, x - w / 2, y - 11, w, 22, 6);
  ctx.fill();
  ctx.fillStyle = '#ffd34d';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 1);
}

function drawBlock(ctx, part) {
  const [tl, tr, br, bl] = part.particles;
  ctx.beginPath();
  ctx.moveTo(tl.x, tl.y); ctx.lineTo(tr.x, tr.y); ctx.lineTo(br.x, br.y); ctx.lineTo(bl.x, bl.y);
  ctx.closePath();
  ctx.fillStyle = '#b07a3e'; ctx.fill();
  ctx.strokeStyle = '#6e4a1f'; ctx.lineWidth = 3; ctx.stroke();
  // Crate planks + cross brace.
  ctx.strokeStyle = 'rgba(110, 74, 31, 0.8)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(tl.x, tl.y); ctx.lineTo(br.x, br.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(tr.x, tr.y); ctx.lineTo(bl.x, bl.y); ctx.stroke();
  const mx = (tl.x + tr.x + br.x + bl.x) / 4, my = (tl.y + tr.y + br.y + bl.y) / 4;
  ctx.fillStyle = '#6e4a1f';
  for (const [cx, cy] of [[tl.x, tl.y], [tr.x, tr.y], [br.x, br.y], [bl.x, bl.y]]) {
    ctx.beginPath(); ctx.arc((cx + mx) / 2, (cy + my) / 2, 2.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlank(ctx, part) {
  const [a, b] = part.particles;
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const half = 8;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * half, a.y + ny * half);
  ctx.lineTo(b.x + nx * half, b.y + ny * half);
  ctx.lineTo(b.x - nx * half, b.y - ny * half);
  ctx.lineTo(a.x - nx * half, a.y - ny * half);
  ctx.closePath();
  ctx.fillStyle = '#c99a55'; ctx.fill();
  ctx.strokeStyle = '#7a5a28'; ctx.lineWidth = 2.5; ctx.stroke();
  // Wood grain along the beam.
  ctx.strokeStyle = 'rgba(122, 90, 40, 0.55)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * 3, a.y + ny * 3);
  ctx.lineTo(b.x + nx * 3, b.y + ny * 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(a.x - nx * 3, a.y - ny * 3);
  ctx.lineTo(b.x - nx * 3, b.y - ny * 3);
  ctx.stroke();
  // Bolt heads at the ends.
  ctx.fillStyle = '#5d4126';
  ctx.beginPath(); ctx.arc(a.x, a.y, 3.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2); ctx.fill();
}

function drawBall(ctx, part) {
  const p = part.particles[0];
  const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.4, p.r * 0.15, p.x, p.y, p.r);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, part.color);
  g.addColorStop(1, '#00000033');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.62, Math.PI * 0.15, Math.PI * 0.6); ctx.stroke();
}

function drawWheel(ctx, part) {
  const p = part.particles[0];
  ctx.fillStyle = '#222';
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#555'; ctx.lineWidth = 3; ctx.stroke();
  ctx.fillStyle = '#c8c8c8';
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 0.42, 0, Math.PI * 2); ctx.fill();
  // Spokes rotate with the roll.
  ctx.strokeStyle = '#888'; ctx.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = part.spin + (i * Math.PI) / 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + Math.cos(a) * p.r * 0.85, p.y + Math.sin(a) * p.r * 0.85);
    ctx.stroke();
  }
  ctx.fillStyle = '#333';
  ctx.beginPath(); ctx.arc(p.x, p.y, 4, 0, Math.PI * 2); ctx.fill();
}

function drawEgg(ctx, part) {
  const p = part.particles[0];
  if (part.broken) {
    // Splatter: shell shards + yolk.
    ctx.fillStyle = '#f6f1e3';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.4;
      ctx.beginPath();
      ctx.ellipse(p.x + Math.cos(a) * 12, p.y + 8 + Math.sin(a) * 3, 5, 3, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2b705';
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 8, 10, 6, 0, 0, Math.PI * 2); ctx.fill();
    return;
  }
  ctx.fillStyle = part.color;
  ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r * 0.85, p.r, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b9b09a'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.arc(p.x - 3, p.y - 5, 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(p.x + 4, p.y - 2, 1.6, 0, Math.PI * 2); ctx.fill();
  if (part.cracked) {
    ctx.strokeStyle = '#8a7f68'; ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x - 6, p.y - 8); ctx.lineTo(p.x - 2, p.y - 2); ctx.lineTo(p.x - 6, p.y + 4);
    ctx.moveTo(p.x + 5, p.y - 9); ctx.lineTo(p.x + 2, p.y - 3); ctx.lineTo(p.x + 6, p.y + 3);
    ctx.stroke();
  }
}

function drawRope(ctx, part, game) {
  const c = part.constraints[0];
  if (!c) return;
  const a = c.a, b = c.b;
  const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
  const slack = Math.max(0, c.rest - Math.hypot(b.x - a.x, b.y - a.y));
  const sag = Math.min(26, slack * 0.6);
  ctx.strokeStyle = '#d8c49a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.quadraticCurveTo(mx, my + sag, b.x, b.y);
  ctx.stroke();
  void game;
}

export function drawPart(ctx, part, game) {
  switch (part.kind) {
    case 'block': drawBlock(ctx, part); break;
    case 'plank': drawPlank(ctx, part); break;
    case 'ball': drawBall(ctx, part); break;
    case 'wheel': drawWheel(ctx, part); break;
    case 'egg': drawEgg(ctx, part); break;
    case 'rope': drawRope(ctx, part, game); break;
    default: break;
  }
}

export function drawDust(ctx, dust) {
  for (const d of dust) {
    const a = Math.max(0, d.life / d.maxLife);
    ctx.fillStyle = `rgba(190, 170, 140, ${a * 0.7})`;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.size * (1.6 - a * 0.6), 0, Math.PI * 2); ctx.fill();
  }
}

// Ghost preview while placing: a see-through part at the mouse.
export function drawGhost(ctx, ghost) {
  if (!ghost) return;
  ctx.save();
  ctx.globalAlpha = 0.55;
  if (ghost.kind === 'plank') {
    const fake = { kind: 'plank', particles: [{ x: ghost.x1, y: ghost.y1 }, { x: ghost.x2, y: ghost.y2 }] };
    drawPlank(ctx, fake);
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath(); ctx.moveTo(ghost.x1, ghost.y1); ctx.lineTo(ghost.x2, ghost.y2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.arc(ghost.x1, ghost.y1, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(ghost.x2, ghost.y2, 5, 0, Math.PI * 2); ctx.fill();
  } else if (ghost.kind === 'ball' || ghost.kind === 'wheel' || ghost.kind === 'egg') {
    const r = ghost.r || 18;
    ctx.fillStyle = ghost.kind === 'egg' ? '#f6f1e3' : '#e2574c';
    ctx.beginPath(); ctx.arc(ghost.x, ghost.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2; ctx.stroke();
  } else if (ghost.kind === 'block') {
    const h = (ghost.size || 52) / 2;
    ctx.fillStyle = '#b07a3e';
    ctx.fillRect(ghost.x - h, ghost.y - h, h * 2, h * 2);
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2;
    ctx.strokeRect(ghost.x - h, ghost.y - h, h * 2, h * 2);
  }
  ctx.restore();
  if (ghost.weld) {
    ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(ghost.weld.x, ghost.weld.y, 12, 0, Math.PI * 2); ctx.stroke();
  }
}

// Full frame: background, terrain, parts (ropes under the rest), dust, ghost.
export function drawGame(ctx, game, time) {
  const shakeMag = game.shake > 0 ? game.shake * 6 : 0;
  const ox = shakeMag ? (Math.sin(time * 91) * shakeMag) : 0;
  const oy = shakeMag ? (Math.cos(time * 113) * shakeMag * 0.7) : 0;
  ctx.save();
  ctx.translate(ox, oy);
  drawBackground(ctx, time, game.shake);
  drawTerrain(ctx);
  for (const part of game.parts) if (part.kind === 'rope') drawPart(ctx, part, game);
  for (const part of game.parts) if (part.kind !== 'rope') drawPart(ctx, part, game);
  drawDust(ctx, game.dust);
  drawGhost(ctx, game.ghost);
  ctx.restore();
  // Basket zone hint (drawn unshaken so it stays readable).
  ctx.strokeStyle = 'rgba(255, 211, 77, 0.0)';
  void BASKET_ZONE;
}
