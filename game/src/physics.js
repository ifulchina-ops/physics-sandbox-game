// Tumbleworks physics — a small custom verlet engine, zero dependencies.
// Bodies are clusters of point particles joined by distance constraints
// (rigid edges + diagonals for solid shapes, soft springs for ropes).
// Collisions are particle-vs-particle circles plus particle-vs-edge
// segments, with restitution and friction applied at contact.

export const MATERIALS = {
  wood:   { density: 1.0, bounce: 0.25, color: '#b07a3f', edge: '#7d5527', label: 'Wood' },
  metal:  { density: 2.6, bounce: 0.15, color: '#9aa7b5', edge: '#5d6b7a', label: 'Metal' },
  rubber: { density: 0.8, bounce: 0.85, color: '#e05252', edge: '#8f2b2b', label: 'Rubber' },
  glass:  { density: 0.9, bounce: 0.35, color: '#7ec8e8', edge: '#3f7ea6', label: 'Glass' },
};

let nextBodyId = 1;

export class Particle {
  constructor(x, y, invMass, radius) {
    this.x = x; this.y = y;
    this.px = x; this.py = y;
    this.invMass = invMass;
    this.r = radius;
    this.body = null; // owning body id, or null for free debris
  }
}

export class Constraint {
  // a, b: particle indices. rest: rest length. stiff: 1 = rigid, <1 = springy.
  // breakAt: strain above which the link snaps (glass), or Infinity.
  constructor(a, b, rest, stiff = 1, breakAt = Infinity) {
    this.a = a; this.b = b; this.rest = rest;
    this.stiff = stiff; this.breakAt = breakAt; this.dead = false;
  }
}

export class Body {
  constructor(kind, material, particleIds, outline) {
    this.id = nextBodyId++;
    this.kind = kind;           // ball | box | plank | triangle | rope | debris
    this.material = material;
    this.particles = particleIds; // indices into world.particles
    this.outline = outline;       // particle ids in draw order (polygon) or null
    this.angle0 = 0;              // rest angle, for topple detection
    this.toppled = false;
    this.dead = false;
    this.bornAt = 0;
  }
}

export class World {
  constructor(width, height) {
    this.w = width; this.h = height;
    this.particles = [];
    this.constraints = [];
    this.bodies = [];
    this.effects = [];   // {kind:'ring'|'spark'|'puff', x,y,r,life,maxLife,color}
    this.debris = [];    // free particles rendered as dots
    this.gravity = 900;  // px/s^2 at 1.0x
    this.gravityScale = 1;
    this.bounce = 0.4;
    this.wind = 0;       // px/s^2 horizontal, decays to 0
    this.time = 0;
    this.collisionEvents = []; // {strength, x, y} drained each step by the game
    this.shake = 0;
  }

  addParticle(x, y, invMass, radius) {
    const p = new Particle(x, y, invMass, radius);
    this.particles.push(p);
    return this.particles.length - 1;
  }

  link(a, b, stiff = 1, breakAt = Infinity) {
    const pa = this.particles[a], pb = this.particles[b];
    const rest = Math.hypot(pa.x - pb.x, pa.y - pb.y) || 1;
    const c = new Constraint(a, b, rest, stiff, breakAt);
    this.constraints.push(c);
    return c;
  }

  // Join every pair of a body's particles with rigid links (a truss), so
  // boxes/planks/triangles hold their shape under load.
  truss(ids, breakAt = Infinity) {
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) this.link(ids[i], ids[j], 1, breakAt);
    }
  }

  finishBody(kind, material, ids, outline) {
    const body = new Body(kind, material, ids, outline);
    for (const id of ids) this.particles[id].body = body.id;
    if (outline && outline.length >= 2) {
      const a = this.particles[outline[0]], b = this.particles[outline[1]];
      body.angle0 = Math.atan2(b.y - a.y, b.x - a.x);
    }
    body.bornAt = this.time;
    this.bodies.push(body);
    return body;
  }

  massFor(material, area) {
    // Heavier material + bigger area = smaller inverse mass.
    const m = MATERIALS[material].density * Math.max(20, area) / 400;
    return 1 / Math.max(0.25, m);
  }

  addBall(x, y, r = 18, material = 'rubber') {
    const inv = this.massFor(material, Math.PI * r * r);
    const id = this.addParticle(x, y, inv, r);
    return this.finishBody('ball', material, [id], null);
  }

  addBox(x, y, w = 56, h = 56, material = 'wood') {
    const inv = this.massFor(material, w * h);
    const hw = w / 2, hh = h / 2, pr = 3;
    const ids = [
      this.addParticle(x - hw, y - hh, inv, pr),
      this.addParticle(x + hw, y - hh, inv, pr),
      this.addParticle(x + hw, y + hh, inv, pr),
      this.addParticle(x - hw, y + hh, inv, pr),
    ];
    const breakAt = material === 'glass' ? 1.35 : Infinity;
    this.truss(ids, breakAt);
    return this.finishBody('box', material, ids, ids);
  }

  addPlank(x, y, len = 150, material = 'wood') {
    const inv = this.massFor(material, len * 18);
    const half = len / 2, pr = 3;
    const ids = [
      this.addParticle(x - half, y, inv, pr),
      this.addParticle(x - half / 3, y, inv, pr),
      this.addParticle(x + half / 3, y, inv, pr),
      this.addParticle(x + half, y, inv, pr),
    ];
    const breakAt = material === 'glass' ? 1.3 : Infinity;
    this.truss(ids, breakAt);
    return this.finishBody('plank', material, ids, ids);
  }

  addTriangle(x, y, size = 64, material = 'wood') {
    const inv = this.massFor(material, size * size * 0.5);
    const pr = 3;
    const ids = [
      this.addParticle(x, y - size * 0.55, inv, pr),
      this.addParticle(x + size * 0.55, y + size * 0.4, inv, pr),
      this.addParticle(x - size * 0.55, y + size * 0.4, inv, pr),
    ];
    const breakAt = material === 'glass' ? 1.35 : Infinity;
    this.truss(ids, breakAt);
    return this.finishBody('triangle', material, ids, ids);
  }

  // A rope/spring: a chain of small particles between two anchor points.
  // anchorA/anchorB may be body particle ids (then it attaches) or null
  // (then the end is a free bead you can grab). Returns the body.
  addRope(x1, y1, x2, y2, segments = 8, springy = true) {
    const ids = [];
    for (let i = 0; i <= segments; i++) {
      const t = i / segments;
      const id = this.addParticle(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t, 1.4, 4);
      ids.push(id);
    }
    for (let i = 0; i < segments; i++) {
      this.link(ids[i], ids[i + 1], springy ? 0.55 : 1);
    }
    return this.finishBody('rope', 'wood', ids, null);
  }

  explode(x, y, radius = 190, power = 2600) {
    this.effects.push({ kind: 'ring', x, y, r: 12, life: 0.45, maxLife: 0.45, color: '#ff9f1c' });
    this.effects.push({ kind: 'ring', x, y, r: 6, life: 0.3, maxLife: 0.3, color: '#ffffff' });
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 120 + Math.random() * 420;
      this.debris.push({
        x, y, px: x - Math.cos(a) * sp * 0.016, py: y - Math.sin(a) * sp * 0.016,
        r: 2 + Math.random() * 3, life: 0.5 + Math.random() * 0.5,
        color: ['#ff9f1c', '#ffd166', '#8d99ae'][i % 3],
      });
    }
    for (const p of this.particles) {
      const dx = p.x - x, dy = p.y - y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < radius && p.invMass > 0) {
        const fall = 1 - d / radius;
        const imp = power * fall * 0.016;
        p.px -= (dx / d) * imp * p.invMass * 30;
        p.py -= (dy / d) * imp * p.invMass * 30 - 30 * fall;
      }
    }
    this.shake = Math.min(14, this.shake + 10);
    this.collisionEvents.push({ strength: 1, x, y });
  }

  applyWind(strength) {
    this.wind = strength;
    for (let i = 0; i < 14; i++) {
      this.effects.push({
        kind: 'streak', x: Math.random() * this.w, y: 60 + Math.random() * (this.h - 120),
        r: 0, life: 0.5, maxLife: 0.5, color: '#ffffff', vx: strength > 0 ? 500 : -500,
      });
    }
  }

  eraseAt(x, y, radius = 34) {
    let removed = 0;
    for (const body of this.bodies) {
      if (body.dead) continue;
      for (const id of body.particles) {
        const p = this.particles[id];
        if (Math.hypot(p.x - x, p.y - y) < radius) {
          body.dead = true; removed++;
          break;
        }
      }
    }
    this.sweepDead();
    return removed;
  }

  clear() {
    this.particles = []; this.constraints = []; this.bodies = [];
    this.effects = []; this.debris = [];
    this.wind = 0; this.shake = 0;
  }

  sweepDead() {
    // Constraints touching a dead body die too; particles stay but are
    // unlinked (they fall as harmless dust and are culled below).
    const deadIds = new Set(this.bodies.filter((b) => b.dead).map((b) => b.id));
    this.constraints = this.constraints.filter((c) => {
      return !deadIds.has(this.particles[c.a].body) && !deadIds.has(this.particles[c.b].body) && !c.dead;
    });
    this.bodies = this.bodies.filter((b) => !b.dead);
  }

  bodyCenter(body) {
    let x = 0, y = 0, n = 0;
    for (const id of body.particles) {
      const p = this.particles[id]; x += p.x; y += p.y; n++;
    }
    return n ? { x: x / n, y: y / n } : { x: 0, y: 0 };
  }

  bodyAngle(body) {
    if (!body.outline || body.outline.length < 2) return 0;
    const a = this.particles[body.outline[0]], b = this.particles[body.outline[1]];
    return Math.atan2(b.y - a.y, b.x - a.x);
  }

  step(dt) {
    this.time += dt;
    const g = this.gravity * this.gravityScale;
    const damp = 0.999;
    for (const p of this.particles) {
      if (p.invMass === 0) continue;
      let vx = (p.x - p.px) * damp;
      let vy = (p.y - p.py) * damp;
      // Rest damping: slow motions (under ~2 px/step) lose half their
      // velocity every step. A resting stack's contact jitter is slow,
      // so it dies out instead of ratcheting into a lean; a real hit,
      // throw or fall is far faster and is untouched.
      if (vx * vx + vy * vy < 4) { vx *= 0.5; vy *= 0.5; }
      p.px = p.x; p.py = p.y;
      p.x += vx + this.wind * dt * dt * 0.6;
      p.y += vy + g * dt * dt;
    }
    for (const d of this.debris) {
      const vx = (d.x - d.px) * 0.99, vy = (d.y - d.py) * 0.99;
      d.px = d.x; d.py = d.y;
      d.x += vx; d.y += vy + g * dt * dt * 0.7;
      d.life -= dt;
    }
    this.debris = this.debris.filter((d) => d.life > 0 && d.y < this.h + 40);
    this.wind *= Math.pow(0.02, dt); // wind gust decays fast
    if (Math.abs(this.wind) < 4) this.wind = 0;

    // Jacobi constraint solve: all corrections are computed from the
    // same start-of-pass positions and applied together, so the solve
    // has no order bias (Gauss-Seidel's fixed order ratchets a resting
    // stack into a lean). Corrections are averaged per particle.
    for (let iter = 0; iter < 6; iter++) {
      const np = this.particles.length;
      const ddx = new Float64Array(np);
      const ddy = new Float64Array(np);
      const cnt = new Float64Array(np);
      for (const c of this.constraints) {
        if (c.dead) continue;
        const a = this.particles[c.a], b = this.particles[c.b];
        const dx = b.x - a.x, dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.0001;
        const strain = Math.abs(dist - c.rest) / c.rest;
        if (strain > c.breakAt) { c.dead = true; continue; }
        const diff = ((dist - c.rest) / dist) * c.stiff;
        const wSum = a.invMass + b.invMass || 0.0001;
        const wa = a.invMass / wSum, wb = b.invMass / wSum;
        ddx[c.a] += dx * diff * wa; ddy[c.a] += dy * diff * wa; cnt[c.a]++;
        ddx[c.b] -= dx * diff * wb; ddy[c.b] -= dy * diff * wb; cnt[c.b]++;
      }
      for (let i = 0; i < np; i++) {
        if (cnt[i] > 0) {
          this.particles[i].x += ddx[i] / cnt[i];
          this.particles[i].y += ddy[i] / cnt[i];
        }
      }
      this.collide();
    }
    this.constraints = this.constraints.filter((c) => !c.dead);
    this.handleBounds();
    for (const e of this.effects) e.life -= dt;
    this.effects = this.effects.filter((e) => e.life > 0);
    this.shake *= Math.pow(0.001, dt);
    if (this.shake < 0.2) this.shake = 0;
  }

  collide() {
    const ps = this.particles;
    const restitution = this.bounce;
    // Alternate the pair order on successive calls: resolving the left
    // contact first every time ratchets a resting stack into a lean.
    this._parity = (this._parity || 0) + 1;
    const rev = this._parity % 2 === 0;
    // Particle vs particle (circle) contacts.
    const n = ps.length;
    for (let ii = 0; ii < n; ii++) {
      const i = rev ? n - 1 - ii : ii;
      const a = ps[i];
      for (let jj = 0; jj < n; jj++) {
        const j = rev ? n - 1 - jj : jj;
        if (rev ? j >= i : j <= i) continue;
        const b = ps[j];
        if (a.body !== null && a.body === b.body) continue; // same body: truss holds it
        const dx = b.x - a.x, dy = b.y - a.y;
        const min = a.r + b.r;
        const d2 = dx * dx + dy * dy;
        if (d2 >= min * min || d2 === 0) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d, ny = dy / d;
        const overlap = min - d;
        const wSum = a.invMass + b.invMass || 0.0001;
        const wa = a.invMass / wSum, wb = b.invMass / wSum;
        a.x -= nx * overlap * wa; a.y -= ny * overlap * wa;
        b.x += nx * overlap * wb; b.y += ny * overlap * wb;
        // Restitution: bounce the relative velocity apart along the normal.
        const rvx = (b.x - b.px) - (a.x - a.px);
        const rvy = (b.y - b.py) - (a.y - a.py);
        const vn = rvx * nx + rvy * ny;
        if (vn < 0) {
          const imp = -(1 + restitution) * vn / wSum;
          a.px += nx * imp * a.invMass * 0.5; a.py += ny * imp * a.invMass * 0.5;
          b.px -= nx * imp * b.invMass * 0.5; b.py -= ny * imp * b.invMass * 0.5;
          if (-vn > 260) this.collisionEvents.push({ strength: Math.min(1, -vn / 900), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
        }
      }
    }
    // Particle vs body edge (segment) contacts — this is what makes
    // boxes stack instead of rolling off each other's corner beads.
    // (Body order alternates with the same parity as above.)
    const bodies = rev ? [...this.bodies].reverse() : this.bodies;
    for (const body of bodies) {
      if (!body.outline || body.outline.length < 2) continue;
      const ids = body.outline;
      for (let e = 0; e < ids.length; e++) {
        const s = this.particles[ids[e]];
        const t = this.particles[ids[(e + 1) % ids.length]];
        for (const p of ps) {
          if (p.body === body.id) continue;
          const ex = t.x - s.x, ey = t.y - s.y;
          const len2 = ex * ex + ey * ey || 0.0001;
          let u = ((p.x - s.x) * ex + (p.y - s.y) * ey) / len2;
          // Only the interior of an edge is a wall: near an endpoint the
          // contact is really corner-vs-corner, and the particle-particle
          // pass already handles it. Treating a clamped endpoint as a wall
          // pushes stacked boxes INTO each other (the endpoint sits
          // directly above/below the other box's corner) and topples
          // every tower.
          if (u <= 0.02 || u >= 0.98) continue;
          const cx = s.x + ex * u, cy = s.y + ey * u;
          const dx = p.x - cx, dy = p.y - cy;
          const d = Math.hypot(dx, dy);
          if (d >= p.r || d === 0) continue;
          const nx = dx / d, ny = dy / d;
          // Two-sided push: the edge's endpoints share the reaction
          // (lever-weighted by u), so a triangle resting on a box
          // pushes the box down AND gets held up itself, instead of
          // falling through while shoving the box's corners aside.
          // Relaxed (half the penetration per pass) so the passes
          // converge on the contact without overshooting.
          const push = (p.r - d) * 0.5;
          const wEdge = s.invMass * (1 - u) + t.invMass * u;
          const wSum = p.invMass + wEdge || 0.0001;
          p.x += nx * push * (p.invMass / wSum);
          p.y += ny * push * (p.invMass / wSum);
          s.x -= nx * push * (s.invMass * (1 - u) / wSum);
          s.y -= ny * push * (s.invMass * (1 - u) / wSum);
          t.x -= nx * push * (t.invMass * u / wSum);
          t.y -= ny * push * (t.invMass * u / wSum);
        }
      }
    }
  }

  handleBounds() {
    const floorY = this.h - 46;
    for (const p of this.particles) {
      if (p.y + p.r > floorY) {
        p.y = floorY - p.r;
        const vy = p.y - p.py;
        if (vy > 0) p.py = p.y + vy * this.bounce * 0.9;
        // Ground friction: bleed horizontal velocity while resting.
        p.px += (p.x - p.px) * 0.08;
        if (Math.abs(p.y - p.py) > 260) {
          this.collisionEvents.push({ strength: Math.min(1, Math.abs(p.y - p.py) / 900), x: p.x, y: p.y });
        }
      }
      if (p.y - p.r < 0) { p.y = p.r; p.py = p.y + (p.y - p.py) * 0.2; }
      if (p.x - p.r < 0) { p.x = p.r; p.px = p.x + (p.x - p.px) * this.bounce * 0.5; }
      if (p.x + p.r > this.w) { p.x = this.w - p.r; p.px = p.x + (p.x - p.px) * this.bounce * 0.5; }
    }
  }
}
