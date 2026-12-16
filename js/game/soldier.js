/**
 * The player's soldier, entrenched in a sandbag bunker.
 * Aims at the locked target, recoils on every shot and
 * projects a faint laser sight onto the current target.
 */

import { SOLDIER_X, SOLDIER_Y } from '../config.js';
import { clamp, roundRectPath } from '../utils/helpers.js';

export class Soldier {
  constructor() {
    this.x = SOLDIER_X;
    this.y = SOLDIER_Y;
    this.aim = -0.05;
    this.recoil = 0;
    this.time = 0;
  }

  get shoulderX() {
    return this.x + 6;
  }

  get shoulderY() {
    return this.y - 44;
  }

  get muzzleX() {
    return this.shoulderX + Math.cos(this.aim) * 34;
  }

  get muzzleY() {
    return this.shoulderY + Math.sin(this.aim) * 34;
  }

  update(dt, target) {
    if (target && !target.dead && !target.exploded) {
      const dx = target.aimX - this.shoulderX;
      const dy = target.aimY - this.shoulderY;
      this.aim = clamp(Math.atan2(dy, dx), -1.1, 0.5);
    } else {
      this.aim += (-0.05 - this.aim) * Math.min(1, dt * 4);
    }
    this.recoil = Math.max(0, this.recoil - dt * 6);
  }

  fire() {
    this.recoil = 1;
  }

  draw(ctx, time, target) {
    this.time = time;
    const breathe = Math.sin(time * 2) * 1;

    this._drawBunkerBack(ctx);
    this._drawLaser(ctx, target);

    ctx.save();
    ctx.translate(this.x, this.y + breathe * 0.4);

    // legs
    ctx.strokeStyle = '#2f3626';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.lineTo(-5, 0);
    ctx.moveTo(0, -22);
    ctx.lineTo(6, 0);
    ctx.stroke();
    // boots
    ctx.strokeStyle = '#20241c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-7, 0);
    ctx.lineTo(-2, 0);
    ctx.moveTo(3, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();

    // torso + vest
    ctx.fillStyle = '#4c5533';
    roundRectPath(ctx, -10, -46 + breathe, 22, 26, 5);
    ctx.fill();
    ctx.fillStyle = '#39402a';
    ctx.fillRect(-10, -38 + breathe, 22, 4);
    ctx.fillRect(-4, -32 + breathe, 5, 9);
    ctx.fillStyle = '#2c3122';
    ctx.fillRect(4, -30 + breathe, 6, 5);

    // head + helmet
    ctx.fillStyle = '#c9a37c';
    ctx.beginPath();
    ctx.arc(0, -52 + breathe, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#5d6b3a';
    ctx.beginPath();
    ctx.arc(0, -53 + breathe, 7, Math.PI * 0.95, Math.PI * 0.05, false);
    ctx.fill();
    roundRectPath(ctx, -8, -54 + breathe, 16, 4, 2);
    ctx.fill();
    ctx.strokeStyle = '#39402a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-5, -50 + breathe);
    ctx.lineTo(5, -50 + breathe);
    ctx.stroke();

    // rifle, pivoted at the shoulder
    ctx.save();
    ctx.translate(this.shoulderX - this.x, this.shoulderY - this.y - breathe);
    ctx.rotate(this.aim);
    ctx.translate(-this.recoil * 5, 0);

    // stock + receiver + barrel
    ctx.fillStyle = '#20241c';
    ctx.fillRect(-13, -3, 14, 6);
    ctx.fillStyle = '#2c3122';
    roundRectPath(ctx, -2, -4, 20, 8, 2);
    ctx.fill();
    ctx.fillStyle = '#20241c';
    ctx.fillRect(18, -2.5, 16, 5);
    // scope
    ctx.fillStyle = '#191c17';
    ctx.fillRect(4, -8, 8, 4);
    // hands
    ctx.fillStyle = '#c9a37c';
    ctx.beginPath();
    ctx.arc(6, 4, 3, 0, Math.PI * 2);
    ctx.arc(14, 2, 3, 0, Math.PI * 2);
    ctx.fill();

    // muzzle flash
    if (this.recoil > 0.7) {
      ctx.save();
      ctx.translate(36, 0);
      ctx.rotate(Math.random() * Math.PI);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = 'rgba(255,220,120,0.95)';
      const sp = 10 + this.recoil * 8;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const r = i % 2 === 0 ? sp : sp * 0.4;
        ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();

    this._drawBunkerFront(ctx);
  }

  _drawLaser(ctx, target) {
    if (!target || target.dead || target.exploded) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 80, 60, 0.22)';
    ctx.lineWidth = 1;
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.moveTo(this.muzzleX, this.muzzleY);
    ctx.lineTo(target.aimX, target.aimY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 80, 60, 0.5)';
    ctx.beginPath();
    ctx.arc(target.aimX, target.aimY, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  _bag(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20, 24, 12, 0.6)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  _drawBunkerBack(ctx) {
    const shades = ['#8a7a52', '#7a6b45', '#6f6040'];
    let row = 0;
    for (const y of [584, 570]) {
      for (let i = 0; i < 6; i++) {
        this._bag(ctx, 52 + i * 36 + (row % 2) * 8, y, 40, 20, shades[(i + row) % 3]);
      }
      row++;
    }
  }

  _drawBunkerFront(ctx) {
    const shades = ['#6f6040', '#8a7a52', '#7a6b45'];
    let row = 0;
    for (const y of [606, 596]) {
      for (let i = 0; i < 6; i++) {
        this._bag(ctx, 46 + i * 38 + (row % 2) * 10, y, 44, 22, shades[(i + row) % 3]);
      }
      row++;
    }
  }
}
