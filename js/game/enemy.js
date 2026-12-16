/**
 * Enemy — an approaching hostile carrying a word.
 *
 * States:
 *   'walk' — advancing toward the defense line
 *   'arm'  — stopped at the line, blinking, about to detonate
 *
 * The engine owns targeting/health logic; this class handles
 * movement, drawing and the word label.
 */

import { VIEW_W, VIEW_H, STOP_X, ENEMY_TYPES, LANES } from '../config.js';
import { rand, clamp, roundRectPath } from '../utils/helpers.js';

export class Enemy {
  /** Label rectangles drawn this frame — used to avoid label overlaps. */
  static labelRects = [];
  constructor({ type, word, laneIndex, speedMul }) {
    this.type = type;
    this.def = ENEMY_TYPES[type];
    this.word = word;
    this.typedIndex = 0;

    const lane = LANES[laneIndex];
    this.laneIndex = laneIndex;
    this.x = VIEW_W + rand(60, 200);
    this.y = lane.y;
    this.scale = lane.scale;

    this.speed = this.def.speed * speedMul * rand(0.92, 1.08);
    this.state = 'walk';
    this.armTimer = 0;
    this.phase = rand(0, Math.PI * 2);
    this.time = 0;
    this.dead = false;      // destroyed by the player
    this.exploded = false;  // detonated at the perimeter
  }

  update(dt, time) {
    this.time = time;
    if (this.state === 'walk') {
      this.x -= this.speed * dt;
      if (this.x <= STOP_X) {
        this.x = STOP_X;
        this.state = 'arm';
        this.armTimer = 0.9;
      }
    } else {
      this.armTimer -= dt;
      if (this.armTimer <= 0) this.exploded = true;
    }
  }

  /** Aim points for bullets and the soldier's laser sight. */
  get aimX() {
    return this.x - 4 * this.scale;
  }

  get aimY() {
    return this.y - this.def.h * this.scale * 0.55;
  }

  get centerY() {
    return this.y - this.def.h * this.scale * 0.5;
  }

  draw(ctx, isTarget) {
    this._drawBody(ctx);
    if (isTarget) this._drawBrackets(ctx);
    this._drawLabel(ctx, isTarget);
  }

  // ---------------------------------------------------------------- drawing

  _drawBody(ctx) {
    const t = this.time;
    const walking = this.state === 'walk';
    const walkCycle = walking ? Math.sin(t * 9 + this.phase) : 0;
    const bob = walking ? Math.abs(Math.sin(t * 9 + this.phase)) * 2 : 0;
    const blink = this.state === 'arm' && Math.floor(t * 9) % 2 === 0;

    // Ground shadow
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#000';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 3, this.def.w * this.scale * 0.6, 5 * this.scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(this.x, this.y - bob);
    ctx.scale(this.scale, this.scale);

    if (this.type === 'scout') this._drawScout(ctx, walkCycle, blink);
    else if (this.type === 'grunt') this._drawGrunt(ctx, walkCycle, blink);
    else this._drawHeavy(ctx, walkCycle, blink);

    if (blink) {
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#ff5c33';
      ctx.fillRect(-this.def.w / 2 - 2, -this.def.h - 2, this.def.w + 4, this.def.h + 2);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // Arming warning ring at the perimeter
    if (this.state === 'arm') {
      const p = 1 - this.armTimer / 0.9;
      ctx.save();
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 30);
      ctx.strokeStyle = '#ff5c33';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x, this.y, (10 + p * 26) * this.scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  /** Light, fast runner. */
  _drawScout(ctx, walk, blink) {
    const body = blink ? '#ff6b5e' : this.def.body;
    const dark = blink ? '#c23a30' : this.def.dark;

    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    // legs
    ctx.beginPath();
    ctx.moveTo(0, -16);
    ctx.lineTo(-5 + walk * 7, 0);
    ctx.moveTo(0, -16);
    ctx.lineTo(6 - walk * 7, 0);
    ctx.stroke();

    ctx.save();
    ctx.rotate(-0.18);
    // torso
    ctx.fillStyle = body;
    roundRectPath(ctx, -6, -38, 12, 24, 3);
    ctx.fill();
    // backpack
    ctx.fillStyle = dark;
    ctx.fillRect(4, -34, 5, 12);
    // head
    ctx.fillStyle = '#2c2f26';
    ctx.beginPath();
    ctx.arc(-2, -42, 4.5, 0, Math.PI * 2);
    ctx.fill();
    // helmet
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(-2, -43, 5.5, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-8, -43.5, 12, 2.5);
    // arm + rifle
    ctx.strokeStyle = dark;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-3, -32);
    ctx.lineTo(-12, -30);
    ctx.stroke();
    ctx.fillStyle = '#20241c';
    ctx.fillRect(-22, -32.5, 14, 3);
    ctx.restore();
  }

  /** Standard infantry with rifle, helmet and radio antenna. */
  _drawGrunt(ctx, walk, blink) {
    const body = blink ? '#ff6b5e' : this.def.body;
    const dark = blink ? '#c23a30' : this.def.dark;

    ctx.strokeStyle = dark;
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    // legs
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(-8 + walk * 6, 0);
    ctx.moveTo(0, -20);
    ctx.lineTo(9 - walk * 6, 0);
    ctx.stroke();

    // backpack + antenna (behind torso)
    ctx.fillStyle = dark;
    roundRectPath(ctx, 8, -42, 8, 20, 2);
    ctx.fill();
    ctx.strokeStyle = dark;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(13, -42);
    ctx.lineTo(13, -54);
    ctx.stroke();

    // torso + vest
    ctx.fillStyle = body;
    roundRectPath(ctx, -9, -44, 18, 26, 4);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-9, -38, 18, 4);
    ctx.fillRect(-2, -32, 4, 8);

    // head + helmet
    ctx.fillStyle = '#2c2f26';
    ctx.beginPath();
    ctx.arc(-2, -50, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(-2, -51, 6.5, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(-9, -51.5, 14, 3);

    // two-handed rifle
    ctx.strokeStyle = dark;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-4, -38);
    ctx.lineTo(-16, -34);
    ctx.moveTo(2, -38);
    ctx.lineTo(-10, -33);
    ctx.stroke();
    ctx.fillStyle = '#20241c';
    ctx.fillRect(-28, -35.5, 20, 4);
    ctx.fillRect(-34, -34.5, 7, 2);
  }

  /** Slow armored brute with a glowing visor. */
  _drawHeavy(ctx, walk, blink) {
    const body = blink ? '#ff6b5e' : this.def.body;
    const dark = blink ? '#c23a30' : this.def.dark;

    // legs — thick struts
    ctx.strokeStyle = dark;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -28);
    ctx.lineTo(-11 + walk * 5, 0);
    ctx.moveTo(0, -28);
    ctx.lineTo(12 - walk * 5, 0);
    ctx.stroke();

    // exhaust pack
    ctx.fillStyle = dark;
    roundRectPath(ctx, 12, -60, 10, 26, 3);
    ctx.fill();
    ctx.fillStyle = '#20241c';
    ctx.fillRect(15, -66, 4, 8);
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = '#3d4234';
    ctx.beginPath();
    ctx.arc(17, -70, 3, 0, Math.PI * 2);
    ctx.arc(20, -74, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // torso armor plates
    ctx.fillStyle = body;
    roundRectPath(ctx, -16, -64, 32, 38, 6);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.fillRect(-16, -64, 32, 6);
    ctx.fillRect(-16, -34, 32, 8);
    roundRectPath(ctx, -22, -62, 7, 12, 2);
    ctx.fill();
    roundRectPath(ctx, 15, -62, 7, 12, 2);
    ctx.fill();

    // helmet with glowing visor
    ctx.fillStyle = dark;
    roundRectPath(ctx, -9, -80, 18, 16, 5);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = '#ff3b30';
    ctx.shadowBlur = 8;
    ctx.fillStyle = blink ? '#ff5c33' : '#ff3b30';
    ctx.fillRect(-7, -74, 12, 3.5);
    ctx.restore();

    // arm cannon
    ctx.fillStyle = '#20241c';
    ctx.fillRect(-38, -52, 26, 7);
    ctx.fillStyle = dark;
    ctx.fillRect(-14, -56, 10, 15);
  }

  /** Yellow corner brackets around the locked target. */
  _drawBrackets(ctx) {
    const w = this.def.w * this.scale;
    const h = this.def.h * this.scale;
    const x0 = this.x - w / 2 - 8;
    const y0 = this.y - h - 12;
    const len = 9;

    ctx.save();
    ctx.strokeStyle = 'rgba(255,210,61,0.9)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    // top-left
    ctx.moveTo(x0, y0 + len);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0 + len, y0);
    // top-right
    ctx.moveTo(x0 + w + 16 - len, y0);
    ctx.lineTo(x0 + w + 16, y0);
    ctx.lineTo(x0 + w + 16, y0 + len);
    // bottom-left
    ctx.moveTo(x0, y0 + h + 24 - len);
    ctx.lineTo(x0, y0 + h + 24);
    ctx.lineTo(x0 + len, y0 + h + 24);
    // bottom-right
    ctx.moveTo(x0 + w + 16 - len, y0 + h + 24);
    ctx.lineTo(x0 + w + 16, y0 + h + 24);
    ctx.lineTo(x0 + w + 16, y0 + h + 24 - len);
    ctx.stroke();
    ctx.restore();
  }

  /** Floating word label — typed letters light up. */
  _drawLabel(ctx, isTarget) {
    const word = this.word;
    const n = word.length;
    const font = '700 19px Consolas, "Courier New", monospace';
    ctx.font = font;
    const cw = ctx.measureText('M').width || 11;
    const padX = 10;
    const w = n * cw + padX * 2;
    const h = 27;
    const labelGap = this.def.h * this.scale + 34;
    let lx = this.x - w / 2;
    let ly = this.y - labelGap;
    if (lx < 6) lx = 6;
    if (lx + w > VIEW_W - 6) lx = VIEW_W - 6 - w;

    // Nudge the label upward when it would cover an already-drawn label.
    const rect = { x: lx, y: ly, w, h };
    for (let pass = 0; pass < 3; pass++) {
      for (const r of Enemy.labelRects) {
        if (rect.x < r.x + r.w && rect.x + rect.w > r.x &&
            rect.y < r.y + r.h && rect.y + rect.h > r.y) {
          rect.y = r.y - rect.h - 4;
        }
      }
    }
    rect.y = clamp(rect.y, 60, VIEW_H);
    Enemy.labelRects.push(rect);
    lx = rect.x;
    ly = rect.y;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 11, 6, 0.86)';
    roundRectPath(ctx, lx, ly, w, h, 4);
    ctx.fill();
    ctx.strokeStyle = isTarget ? 'rgba(255,210,61,0.95)' : 'rgba(154,187,66,0.35)';
    ctx.lineWidth = isTarget ? 1.5 : 1;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < n; i++) {
      let color = 'rgba(230, 238, 214, 0.55)';
      if (i < this.typedIndex) color = '#b8ff57';
      else if (i === this.typedIndex && isTarget) color = '#ffd23d';
      ctx.fillStyle = color;
      ctx.fillText(word[i], lx + padX + i * cw, ly + h / 2 + 1);
    }
    ctx.restore();
  }
}
