// parts.js — factories for the buildable parts. Every part is a small bundle of
// verlet particles + constraints, plus the drawing data render.js needs.
// A part's particles are what the physics moves; its kind decides how it looks.

import { Particle, Constraint } from './physics.js';

let nextId = 1;

const BALL_COLORS = ['#e2574c', '#4c9de2', '#57b25e', '#e2a63d', '#9b6dd6', '#e26d9b'];

export function makeBall(x, y, r = 18, color) {
  const p = new Particle(x, y, r, 1 / (r * r * 0.004));
  p.restitution = 0.55;
  p.friction = 0.25;
  return {
    id: nextId++, kind: 'ball',
    particles: [p], constraints: [],
    color: color || BALL_COLORS[(nextId * 7) % BALL_COLORS.length],
    radius: r,
  };
}

export function makeWheel(x, y, r = 22) {
  const p = new Particle(x, y, r, 1 / (r * r * 0.006));
  p.restitution = 0.15;
  p.friction = 0.05; // rolls easily
  return {
    id: nextId++, kind: 'wheel',
    particles: [p], constraints: [],
    color: '#2b2b2b', radius: r, spin: 0,
  };
}

// A wheel built on an existing particle (e.g. a beam end), so a cart's chassis
// and its wheels are one connected vehicle instead of loose parts.
export function makeWheelOn(p, r = 20) {
  p.r = r;
  p.restitution = 0.15;
  p.friction = 0.05;
  return {
    id: nextId++, kind: 'wheel',
    particles: [p], constraints: [],
    color: '#2b2b2b', radius: r, spin: 0,
  };
}

export function makeEgg(x, y) {
  const p = new Particle(x, y, 14, 1 / 60);
  p.restitution = 0.1;
  p.friction = 0.5;
  return {
    id: nextId++, kind: 'egg',
    particles: [p], constraints: [],
    color: '#f6f1e3', radius: 14, cracked: false, broken: false,
  };
}

// A rigid crate: four corner particles plus an edge-midpoint particle on each
// side, so a side resting on the ground has three contact points and the crate
// stands flat instead of tipping onto a corner. Edges + diagonals + cross
// constraints keep it square.
export function makeBlock(cx, cy, size = 52, angle = 0) {
  const h = size / 2;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  const at = (ox, oy, r) => {
    const x = cx + ox * cos - oy * sin;
    const y = cy + ox * sin + oy * cos;
    const p = new Particle(x, y, r, 1 / 26);
    p.restitution = 0.1;
    p.friction = 0.6;
    // A crate's shape is its eight edge segments, not its corner circles:
    // circle-vs-circle hits between the corners of two stacked crates fight
    // the edge contact and tip the stack, so crate particles skip them.
    p.noCircle = true;
    return p;
  };
  const tl = at(-h, -h, 5), tr = at(h, -h, 5), br = at(h, h, 5), bl = at(-h, h, 5);
  const mt = at(0, -h, 5), mr = at(h, 0, 5), mb = at(0, h, 5), ml = at(-h, 0, 5);
  const rod = (a, b) => new Constraint(a, b, Math.hypot(b.x - a.x, b.y - a.y));
  return {
    id: nextId++, kind: 'block',
    particles: [tl, tr, br, bl, mt, mr, mb, ml],
    constraints: [
      rod(tl, mt), rod(mt, tr), rod(tr, mr), rod(mr, br),
      rod(br, mb), rod(mb, bl), rod(bl, ml), rod(ml, tl),
      rod(tl, br), rod(tr, bl), rod(mt, mb), rod(ml, mr),
    ],
    size,
  };
}

// A beam between two points. Endpoints near an existing particle weld onto it,
// so beams join blocks, beams and wheels into real structures.
export function makePlank(x1, y1, x2, y2, world, weldRadius = 18) {
  const findWeld = (x, y) => {
    let best = null, bestD = weldRadius;
    for (const p of world.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
    return best;
  };
  const a = findWeld(x1, y1) || new Particle(x1, y1, 7, 1 / 8);
  const b = findWeld(x2, y2) || new Particle(x2, y2, 7, 1 / 8);
  a.restitution = 0.15; a.friction = 0.5;
  b.restitution = 0.15; b.friction = 0.5;
  const len = Math.hypot(b.x - a.x, b.y - a.y);
  const part = {
    id: nextId++, kind: 'plank',
    particles: [a, b],
    constraints: [new Constraint(a, b, len)],
    length: len,
  };
  part.shared = [world.particles.includes(a), world.particles.includes(b)];
  return part;
}

// A rope ties two particles (or pinned anchors) with a pull-only constraint.
export function makeRope(pa, pb, slack = 1.04) {
  const rest = Math.hypot(pb.x - pa.x, pb.y - pa.y) * slack;
  return {
    id: nextId++, kind: 'rope',
    particles: [], // rope adds no particles of its own
    constraints: [new Constraint(pa, pb, rest, 'rope')],
    rest,
  };
}

export function makeAnchor(x, y) {
  const p = new Particle(x, y, 4, 0);
  p.pin();
  return p;
}

// Register a part's particles/constraints with the physics world (skipping
// particles the part shares with an older part, e.g. a welded beam end).
// Each particle remembers its part, so a part never collides with its own edges.
export function addPart(world, part) {
  for (const p of part.particles) {
    p._part = part;
    if (!world.particles.includes(p)) world.addParticle(p);
  }
  for (const c of part.constraints) world.addConstraint(c);
  return part;
}

// The solid edges of a part, as particle pairs: a plank's span, a crate's
// eight sides. Balls, wheels, eggs and ropes have no edges (they are circles
// or lines the physics treats on their own).
export function edgesFor(part) {
  if (part.kind === 'plank') {
    return [[part.particles[0], part.particles[1]]];
  }
  if (part.kind === 'block') {
    const [tl, tr, br, bl, mt, mr, mb, ml] = part.particles;
    return [
      [tl, mt], [mt, tr], [tr, mr], [mr, br],
      [br, mb], [mb, bl], [bl, ml], [ml, tl],
    ];
  }
  return [];
}

export function removePart(world, part, parts) {
  // A welded beam end shares its particle with another part: only remove
  // particles no remaining part still uses.
  const keep = new Set();
  for (const other of parts) {
    if (other === part) continue;
    for (const p of other.particles) keep.add(p);
  }
  world.removeParticles(part.particles.filter((p) => !keep.has(p)));
}

// The part whose particle lies closest to (x, y) within `radius`, or null.
export function pickPart(parts, x, y, radius = 26) {
  let best = null, bestD = radius;
  for (const part of parts) {
    for (const p of part.particles) {
      const d = Math.hypot(p.x - x, p.y - y) + p.r * 0.2;
      if (d < bestD) { best = part; bestD = d; }
    }
  }
  return best;
}

// Nearest particle to (x, y) within `radius`, across all parts.
export function nearestParticle(parts, x, y, radius = 30) {
  let best = null, bestD = radius;
  for (const part of parts) {
    for (const p of part.particles) {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { best = p; bestD = d; }
    }
  }
  return best;
}
