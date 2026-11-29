// physics.js — a small verlet point-mass engine: particles, distance constraints
// (rods and ropes), and collisions against static segments and each other.
// Deterministic for a fixed step count: no Math.random() anywhere in here.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The outward normal of a segment for a particle: usually the direction from
// the closest point to the particle — but when the particle sits on (or has
// just crossed) the line, the side it came from, read from its previous
// position. Without this, a particle that dips under the line gets pushed
// further under it instead of back out, and a resting stack slowly sinks
// through the floor.
function segmentNormal(px, py, ppx, ppy, cx, cy, dx, dy) {
  const rx = px - cx, ry = py - cy;
  const d = Math.hypot(rx, ry);
  const len = Math.hypot(dx, dy) || 1;
  // One perpendicular, flipped to face the previous position.
  let nx = -dy / len, ny = dx / len;
  const side = nx * (ppx - cx) + ny * (ppy - cy);
  if (side < -0.001) { nx = -nx; ny = -ny; }
  else if (Math.abs(side) <= 0.001) {
    // No approach history (e.g. freshly spawned on the line): prefer up for
    // a mostly horizontal segment, left for a vertical one.
    if (Math.abs(dx) >= Math.abs(dy)) { nx = 0; ny = -1; }
    else { nx = -1; ny = 0; }
  }
  if (d > 0.0001) {
    const ux = rx / d, uy = ry / d;
    // The current-side normal agrees with the approach side: use it (this
    // keeps tip hits radial). Otherwise the particle crossed the line: use
    // the approach side to push it back out.
    if (ux * nx + uy * ny >= 0) return { nx: ux, ny: uy, d };
    return { nx, ny, d };
  }
  return { nx, ny, d };
}

export class Particle {
  constructor(x, y, radius, invMass) {
    this.x = x; this.y = y;
    this.px = x; this.py = y;
    this.r = radius;
    this.invMass = invMass; // 0 = pinned
    this.pinned = false;
    this.friction = 0.35;
    this.restitution = 0.25;
    this.impact = 0; // hardest hit this step, px per step (for dust + sound)
  }
  get vx() { return this.x - this.px; }
  get vy() { return this.y - this.py; }
  pin() { this.pinned = true; this.invMass = 0; return this; }
}

export class Constraint {
  // kind 'rod': keeps the rest length (push + pull). kind 'rope': pull only.
  constructor(a, b, rest, kind = 'rod') {
    this.a = a; this.b = b; this.rest = rest; this.kind = kind;
  }
}

export class Physics {
  constructor() {
    this.particles = [];
    this.constraints = [];
    this.segments = []; // static {x1,y1,x2,y2,friction}
    this.dynamicSegments = []; // solid edges of parts: {a, b, part, friction}
    this.gravity = 1500; // px per second^2
    this.gravityOn = true;
    this.damping = 0.999;
    this.iterations = 6;
    this.substeps = 3;
  }

  addParticle(p) { this.particles.push(p); return p; }
  addConstraint(c) { this.constraints.push(c); return c; }
  addSegment(x1, y1, x2, y2, friction = 0.5) {
    const s = { x1, y1, x2, y2, friction };
    this.segments.push(s);
    return s;
  }
  removeParticles(list) {
    const dead = new Set(list);
    this.particles = this.particles.filter((p) => !dead.has(p));
    this.constraints = this.constraints.filter((c) => !dead.has(c.a) && !dead.has(c.b));
  }

  step(dt) {
    const sub = dt / this.substeps;
    for (let s = 0; s < this.substeps; s++) {
      this.integrate(sub);
      for (let i = 0; i < this.iterations; i++) this.solveConstraints();
      this.collide(true, true);
    }
  }

  integrate(dt) {
    const g = (this.gravityOn ? this.gravity : 0) * dt * dt;
    for (const p of this.particles) {
      p.impact = 0;
      if (p.pinned) { p.px = p.x; p.py = p.y; continue; }
      const vx = (p.x - p.px) * this.damping;
      const vy = (p.y - p.py) * this.damping;
      p.px = p.x; p.py = p.y;
      p.x += vx;
      p.y += vy + g;
    }
  }

  solveConstraints() {
    for (const c of this.constraints) {
      const a = c.a, b = c.b;
      let dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.0001) continue;
      if (c.kind === 'rope' && d <= c.rest) continue;
      const diff = (d - c.rest) / d;
      const w = a.invMass + b.invMass;
      if (w === 0) continue;
      const fa = a.invMass / w, fb = b.invMass / w;
      a.x += dx * diff * fa; a.y += dy * diff * fa;
      b.x -= dx * diff * fb; b.y -= dy * diff * fb;
    }
  }

  // Contact pass. `push` moves overlapping particles out (and moves their
  // previous positions with them, so a push-out never becomes velocity);
  // `velocities` applies bounce, friction and restitution on the velocities
  // the push-outs left behind.
  collide(push, velocities) {
    // Every push-out below is positional, so it must not become velocity:
    // the velocity is always read BEFORE the push, and the previous position
    // is moved with the push (or set from the bounced velocity) so the push
    // itself adds none. Otherwise a particle spawned touching a surface
    // launches itself, and a resting stack jitters itself apart.
    // Particle vs static segments.
    for (const p of this.particles) {
      if (p.pinned) continue;
      for (const s of this.segments) {
        const dx = s.x2 - s.x1, dy = s.y2 - s.y1;
        const len2 = dx * dx + dy * dy || 1;
        let t = ((p.x - s.x1) * dx + (p.y - s.y1) * dy) / len2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = s.x1 + dx * t, cy = s.y1 + dy * t;
        const nrm = segmentNormal(p.x, p.y, p.px, p.py, cx, cy, dx, dy);
        const d = nrm.d;
        if (d >= p.r) continue;
        const nx = nrm.nx, ny = nrm.ny;
        const pushAmt = p.r - d;
        const vx0 = p.x - p.px, vy0 = p.y - p.py;
        if (push) {
          p.x += nx * pushAmt; p.y += ny * pushAmt;
          p.px += nx * pushAmt; p.py += ny * pushAmt;
        }
        if (velocities) this.bounceOff(p, nx, ny, vx0, vy0, s.friction);
      }
    }
    // Particle vs particle (circle vs circle), weighted by inverse mass.
    // Crate particles skip this: a crate's shape is its edge segments, and
    // corner-circle hits between stacked crates fight the edge contact.
    const ps = this.particles;
    for (let i = 0; i < ps.length; i++) {
      const a = ps[i];
      if (a.noCircle) continue;
      for (let j = i + 1; j < ps.length; j++) {
        const b = ps[j];
        if (b.noCircle) continue;
        const w = a.invMass + b.invMass;
        if (w === 0) continue;
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 < 0.0001) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, ny = dy / d;
        const pushAmt = (min - d) / w;
        const pushA = pushAmt * a.invMass, pushB = pushAmt * b.invMass;
        if (push) {
          a.x -= nx * pushA; a.y -= ny * pushA;
          a.px -= nx * pushA; a.py -= ny * pushA;
          b.x += nx * pushB; b.y += ny * pushB;
          b.px += nx * pushB; b.py += ny * pushB;
        }
        // Restitution on the relative normal velocity (unchanged by the push).
        const rvx = (b.x - b.px) - (a.x - a.px);
        const rvy = (b.y - b.py) - (a.y - a.py);
        const vn = rvx * nx + rvy * ny;
        if (velocities && vn < 0) {
          const imp = -vn * 0.5;
          if (imp > a.impact) a.impact = imp;
          if (imp > b.impact) b.impact = imp;
          const rest = Math.min(a.restitution, b.restitution);
          const jimp = (-(1 + rest) * vn) / w;
          a.px += nx * jimp * a.invMass; a.py += ny * jimp * a.invMass;
          b.px -= nx * jimp * b.invMass; b.py -= ny * jimp * b.invMass;
        }
      }
    }
    // Particle vs solid edges of parts (plank spans, crate sides): this is
    // what lets a ball rest on a bridge or a crate sit on another crate.
    for (const s of this.dynamicSegments) {
      const a = s.a, b = s.b;
      const abx = b.x - a.x, aby = b.y - a.y;
      const len2 = abx * abx + aby * aby || 1;
      for (const p of this.particles) {
        if (p.pinned || p === a || p === b || p._part === s.part) continue;
        // Two crates share one contact manifold, not two: a lower crate's
        // particles under an upper crate's bottom edge must not also collide
        // with that edge, or the two contacts fight and shove the stack
        // sideways. The upper crate resting on the lower crate's top edge
        // (particle above the segment) is the one contact that fires.
        if (p._part && p._part.kind === 'block' && s.part.kind === 'block' &&
            p.y > (a.y + b.y) / 2 + 1) continue;
        let t = ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2;
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const cx = a.x + abx * t, cy = a.y + aby * t;
        const nrm = segmentNormal(p.x, p.y, p.px, p.py, cx, cy, abx, aby);
        const d = nrm.d;
        if (d >= p.r) continue;
        const nx = nrm.nx, ny = nrm.ny;
        // The whole push-out goes to the particle: the edge itself does not
        // give way. (Pushing the edge's endpoints down as well lets a resting
        // load sink the part under it a little every substep, and a stack of
        // crates slowly sinks through the floor.) The edge still moves as a
        // whole through its own particles' gravity, constraints and contacts.
        const pushAmt = p.r - d;
        const vx0 = p.x - p.px, vy0 = p.y - p.py;
        if (push) {
          p.x += nx * pushAmt; p.y += ny * pushAmt;
          p.px += nx * pushAmt; p.py += ny * pushAmt;
        }
        if (velocities) this.bounceOff(p, nx, ny, vx0, vy0, s.friction);
      }
    }
  }

  // Bounce a particle off a surface with normal (nx, ny) and friction mu:
  // reflect the approaching normal velocity with restitution, rub off the
  // tangential velocity. The velocity is the one passed in (read before any
  // push-out), and the previous position is set from the result.
  bounceOff(p, nx, ny, vx0, vy0, friction) {
    const vn0 = vx0 * nx + vy0 * ny;
    if (vn0 >= 0) return;
    const impact = -vn0;
    if (impact > p.impact) p.impact = impact;
    const rest = p.restitution;
    const tx = -ny, ty = nx;
    const vt = vx0 * tx + vy0 * ty;
    const mu = Math.min(p.friction, friction);
    p.px = p.x - (vx0 - nx * vn0 * (1 + rest) - tx * vt * mu);
    p.py = p.y - (vy0 - ny * vn0 * (1 + rest) - ty * vt * mu);
  }
}
