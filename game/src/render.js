// Tumbleworks rendering — pure canvas 2D, no external assets.
// Materials get distinct gradient fills so wood / metal / rubber /
// glass read apart at a glance in screenshots.

import { MATERIALS } from './physics.js';

function bodyGradient(ctx, body, x, y, r) {
  const mat = MATERIALS[body.material] || MATERIALS.wood;
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r * 1.15);
  g.addColorStop(0, lighten(mat.color));
  g.addColorStop(1, mat.color);
  return g;
}

function lighten(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, ((n >> 16) & 255) + 70);
  const g = Math.min(255, ((n >> 8) & 255) + 70);
  const b = Math.min(255, (n & 255) + 70);
  return `rgb(${r},${g},${b})`;
}

export function drawWorld(ctx, world, view) {
  const w = view.width, h = view.height;
  ctx.save();
  if (world.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }

  // Sky + sun + clouds.
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#7fb6dd');
  sky.addColorStop(0.7, '#bcd9ea');
  sky.addColorStop(1, '#e8f1e4');
  ctx.fillStyle = sky;
  ctx.fillRect(-20, -20, w + 40, h + 40);
  ctx.fillStyle = '#ffe9a3';
  ctx.beginPath(); ctx.arc(w - 110, 74, 34, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  for (const [cx, cy, s] of [[180, 90, 1], [520, 60, 0.7], [900, 110, 0.85]]) {
    ctx.beginPath();
    ctx.ellipse(cx, cy, 52 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 30 * s, cy + 6, 34 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant hills.
  ctx.fillStyle = '#8fae7e';
  ctx.beginPath();
  ctx.moveTo(0, h - 46);
  ctx.quadraticCurveTo(w * 0.25, h - 150, w * 0.5, h - 46);
  ctx.quadraticCurveTo(w * 0.75, h - 130, w, h - 46);
  ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.closePath(); ctx.fill();

  // Ground.
  const floorY = h - 46;
  ctx.fillStyle = '#6b8f5e';
  ctx.fillRect(-20, floorY, w + 40, 46);
  ctx.fillStyle = '#57784a';
  ctx.fillRect(-20, floorY, w + 40, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  for (let x = 30; x < w; x += 90) ctx.fillRect(x, floorY + 16, 26, 3);

  drawBodies(ctx, world);
  drawDebris(ctx, world);
  drawEffects(ctx, world);
  drawWind(ctx, world);
  ctx.restore();
}

function drawBodies(ctx, world) {
  for (const body of world.bodies) {
    const mat = MATERIALS[body.material] || MATERIALS.wood;
    if (body.kind === 'ball') {
      const p = world.particles[body.particles[0]];
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = bodyGradient(ctx, body, p.x, p.y, p.r);
      ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = mat.edge; ctx.stroke();
      // Shine + seam so balls read as round, not flat discs.
      ctx.beginPath();
      ctx.arc(p.x - p.r * 0.3, p.y - p.r * 0.35, p.r * 0.35, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fill();
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 0.55, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(0,0,0,0.18)'; ctx.lineWidth = 2; ctx.stroke();
      continue;
    }
    if (body.kind === 'rope') {
      ctx.beginPath();
      body.particles.forEach((id, i) => {
        const p = world.particles[id];
        if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.strokeStyle = '#a97e4f'; ctx.lineWidth = 2; ctx.stroke();
      for (const id of body.particles) {
        const p = world.particles[id];
        ctx.beginPath(); ctx.arc(p.x, p.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#4a2f18'; ctx.fill();
      }
      continue;
    }
    // Polygons: box / plank / triangle.
    const pts = body.outline.map((id) => world.particles[id]);
    if (pts.length < 2) continue;
    const c = world.bodyCenter(body);
    const size = Math.max(20, Math.hypot(pts[0].x - c.x, pts[0].y - c.y));
    ctx.beginPath();
    pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.closePath();
    if (body.material === 'glass') {
      ctx.fillStyle = 'rgba(126,200,232,0.55)';
      ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = mat.edge; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[1].x, pts[1].y);
      ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.stroke();
    } else {
      ctx.fillStyle = bodyGradient(ctx, body, c.x, c.y, size);
      ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = mat.edge; ctx.stroke();
    }
    // Wood grain / metal rivets / rubber tread detail.
    if (body.material === 'wood' && pts.length >= 2) {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 1.5; ctx.stroke();
    }
    if (body.material === 'metal') {
      for (const p of pts) {
        ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
        ctx.fillStyle = '#e8eef4'; ctx.fill();
      }
    }
    if (body.kind === 'plank') {
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      ctx.lineTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke();
    }
  }
}

function drawDebris(ctx, world) {
  for (const d of world.debris) {
    ctx.globalAlpha = Math.max(0, Math.min(1, d.life * 2));
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    ctx.fillStyle = d.color; ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawEffects(ctx, world) {
  for (const e of world.effects) {
    const t = e.life / e.maxLife;
    if (e.kind === 'ring') {
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r + (1 - t) * 150, 0, Math.PI * 2);
      ctx.strokeStyle = e.color; ctx.globalAlpha = t;
      ctx.lineWidth = 6 * t + 1; ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (e.kind === 'streak') {
      ctx.beginPath();
      ctx.moveTo(e.x, e.y);
      ctx.lineTo(e.x - (e.vx || 500) * 0.09, e.y);
      ctx.strokeStyle = e.color; ctx.globalAlpha = t * 0.7;
      ctx.lineWidth = 2; ctx.stroke();
      ctx.globalAlpha = 1;
      e.x += (e.vx || 500) * 0.016;
    }
  }
}

function drawWind(ctx, world) {
  if (Math.abs(world.wind) < 5) return;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(world.wind > 0 ? '💨 wind →' : '← wind 💨', 16, 30);
}

// Ghost preview of what a click will spawn.
export function drawGhost(ctx, tool, x, y, material) {
  if (!x || !tool || tool === 'erase' || tool === 'bomb' || tool === 'wind') return;
  const mat = MATERIALS[material] || MATERIALS.wood;
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = mat.color;
  ctx.strokeStyle = mat.edge; ctx.lineWidth = 2;
  ctx.setLineDash([6, 4]);
  if (tool === 'ball') {
    ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (tool === 'box') {
    ctx.strokeRect(x - 28, y - 28, 56, 56); ctx.fillRect(x - 28, y - 28, 56, 56);
  } else if (tool === 'plank') {
    ctx.strokeRect(x - 75, y - 9, 150, 18); ctx.fillRect(x - 75, y - 9, 150, 18);
  } else if (tool === 'triangle') {
    ctx.beginPath();
    ctx.moveTo(x, y - 35); ctx.lineTo(x + 35, y + 26); ctx.lineTo(x - 35, y + 26);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}
