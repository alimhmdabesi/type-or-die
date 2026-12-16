/**
 * Lightweight particle system: sparks, smoke, shockwave rings,
 * explosion flashes and floating score text.
 */

import { rand, pick } from '../utils/helpers.js';

export class Particles {
  constructor() {
    this.list = [];
  }

  clear() {
    this.list.length = 0;
  }

  _add(p) {
    if (this.list.length < 400) this.list.push(p);
  }

  /** Big or small explosion at a world position. */
  explosion(x, y, big = false) {
    const sparks = big ? 34 : 22;
    for (let i = 0; i < sparks; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(50, big ? 420 : 280);
      this._add({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 40,
        life: rand(0.25, 0.75),
        maxLife: 0.75,
        size: rand(1.5, 3.5),
        color: pick(['#ffd23d', '#ff9a3d', '#ff5c33', '#fff2a8']),
      });
    }
    const smoke = big ? 10 : 6;
    for (let i = 0; i < smoke; i++) {
      this._add({
        kind: 'smoke',
        x: x + rand(-8, 8),
        y: y + rand(-8, 8),
        vx: rand(-20, 20),
        vy: rand(-60, -25),
        life: rand(0.7, 1.4),
        maxLife: 1.4,
        size: rand(8, big ? 24 : 16),
      });
    }
    this._add({ kind: 'ring', x, y, life: 0.4, maxLife: 0.4, size: big ? 110 : 70 });
    this._add({ kind: 'flash', x, y, life: 0.09, maxLife: 0.09, size: big ? 130 : 90 });
  }

  /** Small impact sparks — used when a tracer lands. */
  spark(x, y) {
    for (let i = 0; i < 4; i++) {
      const a = rand(0, Math.PI * 2);
      const sp = rand(30, 130);
      this._add({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: rand(0.12, 0.3),
        maxLife: 0.3,
        size: rand(1, 2),
        color: pick(['#ffd23d', '#fff2a8', '#ff9a3d']),
      });
    }
  }

  /** Muzzle flash smoke puff at the rifle. */
  muzzle(x, y) {
    this._add({
      kind: 'smoke',
      x: x + rand(-2, 2),
      y: y + rand(-2, 2),
      vx: rand(-10, 30),
      vy: rand(-30, -8),
      life: rand(0.3, 0.6),
      maxLife: 0.6,
      size: rand(3, 6),
    });
  }

  /** Floating combat text, e.g. "+120". */
  text(x, y, str, color = '#c8f55a') {
    this._add({ kind: 'text', x, y, vx: 0, vy: -42, life: 1, maxLife: 1, str, color });
  }

  update(dt) {
    for (const p of this.list) {
      p.life -= dt;
      if (p.kind === 'spark') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 340 * dt;
        p.vx *= (1 - 1.6 * dt);
      } else if (p.kind === 'smoke') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      } else if (p.kind === 'text') {
        p.y += p.vy * dt;
      }
    }
    this.list = this.list.filter((p) => p.life > 0);
  }

  draw(ctx) {
    for (const p of this.list) {
      const k = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'spark') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = k;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * k + 0.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'smoke') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.28 * k;
        ctx.fillStyle = '#4a4f42';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1.6 - k * 0.6), 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'ring') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = k;
        ctx.strokeStyle = '#ffb347';
        ctx.lineWidth = 3 * k + 1;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - k) + 4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === 'flash') {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = k * 0.9;
        const g = ctx.createRadialGradient(p.x, p.y, 2, p.x, p.y, p.size);
        g.addColorStop(0, 'rgba(255,240,190,0.95)');
        g.addColorStop(1, 'rgba(255,140,40,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'text') {
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = Math.min(1, k * 1.6);
        ctx.font = '700 19px Consolas, "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = p.color;
        ctx.fillText(p.str, p.x, p.y);
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
}
