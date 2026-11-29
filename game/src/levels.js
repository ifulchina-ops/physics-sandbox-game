// Tumbleworks levels — demolition challenges and free-play presets.
// A level is a list of spawn calls plus the shot budget for Demolition
// mode. Blocks start "standing"; a block counts as toppled when it has
// moved far from its spawn spot or tipped past ~50 degrees.

export const LEVELS = [
  {
    id: 1, name: 'Level 1 — The Little Tower',
    shots: 5, par: 3,
    blurb: 'A neat wooden tower. Five shots — knock every block down.',
    build(world) {
      const cx = world.w / 2;
      const floor = world.h - 46;
      for (let row = 0; row < 4; row++) {
        const y = floor - 28 - row * 62;
        world.addBox(cx, y, 56, 56, 'wood');
      }
      world.addTriangle(cx, floor - 268, 64, 'wood');
      world.addBox(cx - 90, floor - 28, 56, 56, 'metal');
      world.addBox(cx + 90, floor - 28, 56, 56, 'metal');
    },
  },
  {
    id: 2, name: 'Level 2 — Glass House',
    shots: 4, par: 3,
    blurb: 'Glass shatters on hard hits. Aim for the middle — one good shot can do it.',
    build(world) {
      const cx = world.w / 2;
      const floor = world.h - 46;
      for (let col = -1; col <= 1; col++) {
        for (let row = 0; row < 3; row++) {
          world.addBox(cx + col * 62, floor - 28 - row * 62, 56, 56, 'glass');
        }
      }
      world.addPlank(cx, floor - 189, 220, 'wood');
      world.addBox(cx, floor - 226, 56, 56, 'rubber');
      world.addBox(cx - 150, floor - 28, 56, 56, 'wood');
      world.addBox(cx + 150, floor - 28, 56, 56, 'wood');
    },
  },
  {
    id: 3, name: 'Level 3 — The Fortress',
    shots: 6, par: 4,
    blurb: 'Metal base, wooden walls, rubber roof. Heavy balls help — metal is dense.',
    build(world) {
      const cx = world.w / 2;
      const floor = world.h - 46;
      for (let col = -2; col <= 2; col++) {
        world.addBox(cx + col * 62, floor - 28, 56, 56, 'metal');
      }
      for (let col = -1; col <= 1; col++) {
        world.addBox(cx + col * 62, floor - 28 - 62, 56, 56, 'wood');
        world.addBox(cx + col * 62, floor - 28 - 124, 56, 56, 'wood');
      }
      world.addPlank(cx, floor - 189, 260, 'wood');
      world.addTriangle(cx - 70, floor - 222, 60, 'rubber');
      world.addTriangle(cx + 70, floor - 222, 60, 'rubber');
      world.addBall(cx - 200, floor - 60, 26, 'rubber');
      world.addBall(cx + 200, floor - 60, 26, 'rubber');
    },
  },
  {
    id: 4, name: 'Level 4 — Domino Bridge',
    shots: 3, par: 2,
    blurb: 'Three shots only. Tip the first domino and let the chain do the work.',
    build(world) {
      const cx = world.w / 2;
      const floor = world.h - 46;
      for (let i = 0; i < 7; i++) {
        // Dominoes: tall thin boxes standing on end.
        world.addBox(cx - 210 + i * 70, floor - 60, 18, 120, 'wood');
      }
      world.addBox(cx + 260, floor - 28, 56, 56, 'glass');
      world.addBox(cx + 260, floor - 90, 56, 56, 'glass');
      world.addBox(cx - 260, floor - 28, 56, 56, 'metal');
    },
  },
];

// Free-play preset scenes (Sandbox mode, "Preset" button cycles them).
export const PRESETS = [
  {
    name: 'Pyramid',
    build(world) {
      const cx = world.w / 2;
      const floor = world.h - 46;
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i < 4 - row; i++) {
          world.addBox(cx + (i - (3 - row) / 2) * 62, floor - 28 - row * 62, 56, 56, row % 2 ? 'metal' : 'wood');
        }
      }
      world.addBall(cx - 260, floor - 90, 30, 'rubber');
      world.addBall(cx + 260, floor - 90, 30, 'rubber');
    },
  },
  {
    name: 'Rope Bridge',
    build(world) {
      const cx = world.w / 2;
      const floor = world.h - 46;
      world.addBox(cx - 320, floor - 28, 56, 56, 'metal');
      world.addBox(cx + 320, floor - 28, 56, 56, 'metal');
      world.addRope(cx - 290, floor - 200, cx + 290, floor - 200, 12, true);
      for (let i = 0; i < 5; i++) world.addBox(cx - 160 + i * 80, floor - 230, 44, 44, 'wood');
      world.addBall(cx, floor - 320, 24, 'rubber');
    },
  },
  {
    name: 'Domino Run',
    build(world) {
      const floor = world.h - 46;
      for (let i = 0; i < 10; i++) {
        world.addBox(150 + i * 95, floor - 60, 18, 120, i % 3 === 0 ? 'rubber' : 'wood');
      }
      world.addBall(120, floor - 200, 28, 'metal');
      world.addPlank(world.w / 2, floor - 180, 300, 'wood');
    },
  },
  {
    name: 'Catapult Yard',
    build(world) {
      const floor = world.h - 46;
      world.addPlank(300, floor - 60, 260, 'wood');
      world.addBox(300, floor - 28, 56, 56, 'metal');
      world.addBall(180, floor - 120, 26, 'rubber');
      world.addBox(700, floor - 28, 56, 56, 'glass');
      world.addBox(700, floor - 90, 56, 56, 'glass');
      world.addBox(760, floor - 28, 56, 56, 'glass');
      world.addRope(880, floor - 260, 1080, floor - 260, 8, true);
      world.addBall(980, floor - 290, 22, 'metal');
    },
  },
];

// Snapshot the standing state of every block so toppling can be scored.
export function snapshotStanding(world) {
  return world.bodies.map((b) => ({
    id: b.id,
    x: world.bodyCenter(b).x,
    y: world.bodyCenter(b).y,
    angle: world.bodyAngle(b),
  }));
}

export function countToppled(world, snapshot) {
  let toppled = 0;
  for (const s of snapshot) {
    const body = world.bodies.find((b) => b.id === s.id);
    if (!body) { toppled++; continue; } // gone (erased/shattered) counts as down
    const c = world.bodyCenter(body);
    const moved = Math.hypot(c.x - s.x, c.y - s.y);
    let dAngle = Math.abs(world.bodyAngle(body) - s.angle);
    if (dAngle > Math.PI) dAngle = Math.PI * 2 - dAngle;
    if (moved > 70 || dAngle > 0.9) toppled++;
  }
  return toppled;
}
