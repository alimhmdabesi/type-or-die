/**
 * Tracer round — a fast glowing streak from the soldier's muzzle
 * to the locked enemy. Purely cosmetic: the damage is applied the
 * instant the correct key is pressed, which keeps typing input
 * perfectly in sync with gameplay.
 */

import { BULLET_SPEED } from '../config.js';

export class Bullet {
  constructor(x, y, tx, ty) {
    this.x = x;
    this.y = y;
    const d = Math.hypot(tx - x, ty - y) || 1;
    this.vx = ((tx - x) / d) * BULLET_SPEED;
    this.vy = ((ty - y) / d) * BULLET_SPEED;
    this.totalTime = d / BULLET_SPEED;
    this.t = 0;
    this.done = false;
    this.ex = tx;
    this.ey = ty;
  }

  update(dt) {
    this.t += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.t >= this.totalTime) this.done = true;
  }

  draw(ctx) {
    const d = Math.hypot(this.vx, this.vy) || 1;
    const tail = 16;
    const bx = this.x - (this.vx / d) * tail;
    const by = this.y - (this.vy / d) * tail;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    ctx.strokeStyle = 'rgba(255,214,110,0.95)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(this.x, this.y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,220,0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(this.x, this.y);
    ctx.stroke();

    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(this.x, this.y, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
