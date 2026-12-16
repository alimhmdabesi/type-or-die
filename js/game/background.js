/**
 * Battlefield background — night sky, moon, ruined skyline, hills,
 * drifting fog and scattered debris. All props are generated once
 * at module load (deterministic for the session) and re-drawn
 * cheaply every frame.
 */

import { VIEW_W, VIEW_H, HORIZON_Y, DEFENSE_X } from '../config.js';
import { rand } from '../utils/helpers.js';

const stars = Array.from({ length: 110 }, () => ({
  x: rand(0, VIEW_W),
  y: rand(0, HORIZON_Y - 90),
  r: rand(0.4, 1.4),
  p: rand(0, Math.PI * 2),
}));

const hills = [];
{
  let hx = -40;
  while (hx < VIEW_W + 60) {
    hills.push({ x: hx, y: HORIZON_Y - rand(6, 62) });
    hx += rand(70, 150);
  }
}

const buildings = [];
{
  let bx = 24;
  while (bx < VIEW_W) {
    const bw = rand(42, 112);
    const bh = rand(42, 165);
    const windows = [];
    const rows = Math.floor(bh / 26);
    for (let r = 0; r < rows; r++) {
      if (Math.random() < 0.3) {
        windows.push({ y: HORIZON_Y - bh + 12 + r * 26, on: Math.random() < 0.5 });
      }
    }
    buildings.push({ x: bx, w: bw, h: bh, windows });
    bx += bw + rand(14, 64);
  }
}

const rocks = Array.from({ length: 26 }, () => ({
  x: rand(0, VIEW_W),
  y: rand(HORIZON_Y + 22, VIEW_H - 12),
  r: rand(2, 7),
}));

const debris = Array.from({ length: 16 }, () => ({
  x: rand(0, VIEW_W),
  y: rand(HORIZON_Y + 10, VIEW_H - 8),
  w: rand(10, 34),
  h: rand(2, 5),
}));

const fogBlobs = Array.from({ length: 42 }, () => ({
  x: rand(0, VIEW_W),
  y: rand(HORIZON_Y + 12, VIEW_H - 26),
  r: rand(34, 92),
  sp: rand(4, 13),
  a: rand(0.02, 0.055),
}));

const wirePosts = [];
{
  let px = 340;
  while (px < VIEW_W) {
    wirePosts.push(px);
    px += rand(140, 190);
  }
}

export function drawBackground(ctx, time) {
  // ---- sky
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  sky.addColorStop(0, '#04060a');
  sky.addColorStop(0.7, '#0a1118');
  sky.addColorStop(1, '#1a1210');
  ctx.fillStyle = sky;
  ctx.fillRect(-2, -2, VIEW_W + 4, HORIZON_Y + 2);

  // ---- stars
  ctx.fillStyle = '#cfd8c2';
  for (const s of stars) {
    ctx.globalAlpha = 0.2 + 0.5 * Math.abs(Math.sin(time * 0.7 + s.p));
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ---- moon
  ctx.globalAlpha = 0.08;
  ctx.fillStyle = '#d9dcc9';
  ctx.beginPath();
  ctx.arc(1060, 120, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#d9dcc9';
  ctx.beginPath();
  ctx.arc(1060, 120, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(160, 168, 148, 0.55)';
  for (const [mx, my, mr] of [[1050, 112, 5], [1072, 128, 4], [1058, 134, 3]]) {
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- ruined skyline
  ctx.fillStyle = '#0b100c';
  for (const b of buildings) {
    ctx.fillRect(b.x, HORIZON_Y - b.h, b.w, b.h);
    if (b.windows.length) {
      for (const w of b.windows) {
        if (w.on) {
          ctx.fillStyle = '#4a431f';
          ctx.fillRect(b.x + 8, w.y, 4, 6);
          ctx.fillStyle = '#0b100c';
        }
      }
    }
  }

  // ---- far hills
  ctx.fillStyle = '#080d08';
  ctx.beginPath();
  ctx.moveTo(-40, HORIZON_Y);
  for (const h of hills) ctx.lineTo(h.x, h.y);
  ctx.lineTo(VIEW_W + 40, HORIZON_Y);
  ctx.closePath();
  ctx.fill();

  // ---- ground
  const gr = ctx.createLinearGradient(0, HORIZON_Y, 0, VIEW_H);
  gr.addColorStop(0, '#141a10');
  gr.addColorStop(1, '#0b0f09');
  ctx.fillStyle = gr;
  ctx.fillRect(-2, HORIZON_Y, VIEW_W + 4, VIEW_H - HORIZON_Y + 2);

  // horizon embers glow
  ctx.fillStyle = 'rgba(120, 60, 30, 0.14)';
  ctx.fillRect(0, HORIZON_Y - 12, VIEW_W, 12);

  // scattered debris & planks
  ctx.fillStyle = '#1a2213';
  for (const r of rocks) {
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, r.r, r.r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#10140c';
  for (const d of debris) ctx.fillRect(d.x, d.y, d.w, d.h);

  // ---- barbed wire fence line
  ctx.strokeStyle = 'rgba(60, 70, 50, 0.7)';
  ctx.lineWidth = 3;
  for (const px of wirePosts) {
    ctx.beginPath();
    ctx.moveTo(px, HORIZON_Y + 46);
    ctx.lineTo(px, HORIZON_Y + 10);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(90, 100, 80, 0.35)';
  ctx.lineWidth = 1;
  for (const px of wirePosts) {
    const next = px + 160;
    ctx.beginPath();
    ctx.moveTo(px, HORIZON_Y + 16);
    ctx.quadraticCurveTo((px + next) / 2, HORIZON_Y + 34, next, HORIZON_Y + 16);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(px, HORIZON_Y + 26);
    ctx.quadraticCurveTo((px + next) / 2, HORIZON_Y + 42, next, HORIZON_Y + 26);
    ctx.stroke();
  }

  // ---- drifting fog
  for (const f of fogBlobs) {
    let x = (f.x - time * f.sp) % VIEW_W;
    if (x < -f.r) x += VIEW_W + f.r * 2;
    ctx.globalAlpha = f.a;
    ctx.fillStyle = '#96aa82';
    ctx.beginPath();
    ctx.ellipse(x, f.y, f.r, f.r * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

/** Pulsing red perimeter laser with a warning sign. */
export function drawDefenseLine(ctx, time) {
  const pulse = 0.32 + 0.24 * Math.sin(time * 3);
  ctx.save();

  ctx.strokeStyle = `rgba(229, 72, 77, ${pulse})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([10, 14]);
  ctx.beginPath();
  ctx.moveTo(DEFENSE_X, HORIZON_Y + 8);
  ctx.lineTo(DEFENSE_X, VIEW_H - 10);
  ctx.stroke();
  ctx.setLineDash([]);

  // beacon
  ctx.fillStyle = `rgba(229, 72, 77, ${0.5 + 0.5 * Math.sin(time * 3)})`;
  ctx.beginPath();
  ctx.arc(DEFENSE_X, HORIZON_Y + 8, 4, 0, Math.PI * 2);
  ctx.fill();

  // sign
  ctx.fillStyle = 'rgba(10, 14, 8, 0.72)';
  ctx.fillRect(DEFENSE_X - 58, HORIZON_Y + 14, 116, 18);
  ctx.strokeStyle = 'rgba(154, 187, 66, 0.4)';
  ctx.lineWidth = 1;
  ctx.strokeRect(DEFENSE_X - 58, HORIZON_Y + 14, 116, 18);
  ctx.fillStyle = 'rgba(214, 221, 200, 0.72)';
  ctx.font = '700 10px Consolas, "Courier New", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('DEFENSE PERIMETER', DEFENSE_X, HORIZON_Y + 23);

  ctx.restore();
}
