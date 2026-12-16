/**
 * Engine — the heart of TYPE OR DIE.
 *
 * Owns the game loop, wave director, enemy spawning, targeting/typing
 * logic, scoring, integrity, and all canvas rendering.
 *
 * The engine never touches the DOM HUD directly except through the
 * injected HUD adapter, keeping game logic and presentation separate.
 */

import {
  VIEW_W, VIEW_H, DEFENSE_X, DIFFICULTIES, ENEMY_TYPES, LANES,
  MAX_ON_SCREEN,
} from '../config.js';
import { Enemy } from './enemy.js';
import { Soldier } from './soldier.js';
import { Bullet } from './bullet.js';
import { Particles } from './particles.js';
import { drawBackground, drawDefenseLine } from './background.js';
import { acquireWord, releaseWord, resetWords } from './words.js';
import { clamp, rand, randInt, weightedPick } from '../utils/helpers.js';

const WAVE_SUBS = [
  'HOSTILES INBOUND',
  'THEY KEEP COMING',
  'HEAVY ARMOR DETECTED',
  'NO REINFORCEMENTS COMING',
  'HOLD THE LINE',
  'EYES ON THE HORIZON',
];

export class Engine {
  /**
   * @param {{canvas: HTMLCanvasElement, sfx: object, hud: object,
   *          onGameOver: Function}} deps
   */
  constructor({ canvas, sfx, hud, onGameOver }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sfx = sfx;
    this.hud = hud;
    this.onGameOver = onGameOver;

    this.renderScale = 1;
    this.running = false;
    this.paused = false;
    this.raf = 0;
    this.loop = this.loop.bind(this);
  }

  setRenderScale(s) {
    this.renderScale = s;
  }

  // ------------------------------------------------------------- lifecycle

  start(difficultyId) {
    this.difficultyId = difficultyId;
    this.diff = DIFFICULTIES[difficultyId] || DIFFICULTIES.soldier;

    this.score = 0;
    this.kills = 0;
    this.streak = 0;
    this.maxStreak = 0;
    this.health = this.diff.health;

    this.enemies = [];
    this.bullets = [];
    this.particles = new Particles();
    this.soldier = new Soldier();
    this.target = null;

    this.stats = { total: 0, correct: 0, errors: 0 };
    this.time = 0;
    this.statTimer = 0;
    this.shake = 0;
    this.waveLeaked = false;

    // Wave director — begin with wave 1 inbound.
    this.waveNum = 0;
    this.pendingWave = 1;
    this.phase = 'incoming';
    this.phaseTimer = 2.2;
    this.toSpawn = 0;
    this.spawnTimer = 0;
    this.lastLane = -1;

    resetWords();

    this.hud.show(true);
    this.hud.setHealth(1);
    this.hud.setScore(0);
    this.hud.setStreak(0);
    this.hud.setWave(1);
    this.hud.setStats(0, 100);
    this.hud.setWord(null, 0);
    this.hud.banner(`WAVE 1`, WAVE_SUBS[0]);

    this.running = true;
    this.paused = false;
    this.last = performance.now();
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.loop);
  }

  pause() {
    if (this.running && !this.paused) this.paused = true;
  }

  resume() {
    if (this.running && this.paused) {
      this.paused = false;
      this.last = performance.now();
    }
  }

  destroy() {
    this.running = false;
    this.paused = false;
    cancelAnimationFrame(this.raf);
    resetWords();
  }

  // ------------------------------------------------------------------ loop

  loop(t) {
    if (!this.running) return;
    const dt = Math.min((t - this.last) / 1000, 0.05);
    this.last = t;
    if (!this.paused) this.update(dt);
    this.draw();
    this.raf = requestAnimationFrame(this.loop);
  }

  // ---------------------------------------------------------------- update

  update(dt) {
    this.time += dt;
    this.shake = Math.max(0, this.shake - 26 * dt);

    if (this.phase === 'incoming') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) this._beginWave();
    } else {
      this._updateSpawning(dt);
      if (this.toSpawn === 0 && this.enemies.length === 0) this._waveCleared();
    }

    for (const en of this.enemies) en.update(dt, this.time);

    // Breaches — enemies that reached the perimeter and detonated.
    for (const en of this.enemies) {
      if (en.exploded && this._enemyBreached(en)) return; // game over
    }
    this.enemies = this.enemies.filter((e) => !e.dead && !e.exploded);

    for (const b of this.bullets) b.update(dt);
    for (const b of this.bullets) {
      if (b.done) this.particles.spark(b.ex, b.ey);
    }
    this.bullets = this.bullets.filter((b) => !b.done);

    this.particles.update(dt);
    this.soldier.update(dt, this.target);

    // Throttled HUD stat refresh.
    this.statTimer += dt;
    if (this.statTimer >= 0.3) {
      this.statTimer = 0;
      this.hud.setStats(this._wpm(), this._accuracy());
    }
  }

  // ---------------------------------------------------------- wave director

  _beginWave() {
    this.waveNum = this.pendingWave;
    this.phase = 'combat';
    this.waveLeaked = false;
    this.toSpawn = Math.round((5 + this.waveNum * 2) * this.diff.waveSize);
    this.spawnTimer = 0.6;
    this.speedMul = Math.min(
      this.diff.speedCap,
      this.diff.speedMul * (1 + (this.waveNum - 1) * 0.06)
    );
    this.spawnInterval = clamp(
      this.diff.spawnBase * Math.pow(0.93, this.waveNum - 1),
      0.55,
      this.diff.spawnBase
    );
    this.hud.setWave(this.waveNum);
    this.sfx.wave();
    this.hud.banner(
      `WAVE ${this.waveNum}`,
      WAVE_SUBS[Math.min(this.waveNum - 1, WAVE_SUBS.length - 1)]
    );
  }

  _updateSpawning(dt) {
    if (this.toSpawn <= 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    if (this.enemies.length >= MAX_ON_SCREEN) return; // wait for breathing room
    this._spawnEnemy();
    this.toSpawn--;
    this.spawnTimer = this.spawnInterval * rand(0.85, 1.15);
  }

  _spawnEnemy() {
    const type = this._rollEnemyType();
    const tier = this._tierForEnemy(type);
    let lane = randInt(0, LANES.length - 1);
    if (lane === this.lastLane) lane = randInt(0, LANES.length - 1);
    this.lastLane = lane;

    const enemy = new Enemy({
      type,
      word: acquireWord(tier),
      laneIndex: lane,
      speedMul: this.speedMul,
    });
    this.enemies.push(enemy);
  }

  _rollEnemyType() {
    const n = this.waveNum;
    return weightedPick(Object.keys(ENEMY_TYPES), [
      Math.max(0.8, 5 - n * 0.4),
      Math.min(1 + n * 0.8, 7),
      n >= 2 ? Math.min((n - 1) * 0.9, 6) : 0,
    ]);
  }

  _tierForEnemy(type) {
    const n = this.waveNum;
    if (type === 'scout') return 'short';
    if (type === 'grunt') return n < 3 ? (Math.random() < 0.4 ? 'short' : 'medium') : 'medium';
    return n < 4 ? 'medium' : (Math.random() < 0.45 ? 'medium' : 'long');
  }

  _waveCleared() {
    if (this.waveLeaked) {
      // Wave survived, but hostiles breached — no bonus.
      this.hud.banner(`WAVE ${this.waveNum} CLEARED`, 'PERIMETER COMPROMISED');
    } else {
      const bonus = Math.round(100 * this.waveNum * this.diff.scoreMul);
      this.score += bonus;
      this.hud.setScore(this.score);
      this.particles.text(VIEW_W / 2, 320, `WAVE BONUS +${bonus}`);
      this.hud.banner(`WAVE ${this.waveNum} CLEARED`, 'FLAWLESS DEFENSE');
    }
    this.sfx.clear();
    this.pendingWave = this.waveNum + 1;
    this.phase = 'incoming';
    this.phaseTimer = 2.6;
    this.hud.setWave(this.pendingWave);
  }

  // ----------------------------------------------------------- typing input

  /** Keyboard entry point. Returns true when the key was consumed. */
  handleKey(key) {
    if (!this.running || this.paused) return false;
    if (key.length !== 1) return false;
    this.inputChar(key.toLowerCase());
    return true;
  }

  /**
   * True when `ch` is part of gameplay right now — either the next letter
   * of the active target, or the first letter of a fresh enemy word that
   * pressing `ch` would acquire. The app uses this so hotkeys (e.g. the
   * "P" pause key) never steal a letter the player is trying to type.
   */
  expectsChar(ch) {
    if (!this.running || this.paused) return false;
    if (this.target && (this.target.dead || this.target.exploded)) this.target = null;
    if (this.target) return this.target.word[this.target.typedIndex] === ch;
    return this.enemies.some(
      (e) => !e.exploded && !e.dead && e.typedIndex === 0 && e.word[0] === ch
    );
  }

  /** A single character of input (works for touch keyboards too). */
  inputChar(ch) {
    if (!this.running || this.paused) return;
    if (!/^[a-z]$/.test(ch)) return;
    this.stats.total++;

    if (this.target && (this.target.dead || this.target.exploded)) this.target = null;

    if (!this.target) {
      const candidates = this.enemies
        .filter((e) => !e.exploded && !e.dead && e.typedIndex === 0 && e.word[0] === ch)
        .sort((a, b) => a.x - b.x); // closest to the perimeter first
      if (candidates.length) this.target = candidates[0];
    }

    if (this.target && this.target.word[this.target.typedIndex] === ch) {
      this._fireAt(this.target);
    } else {
      this._mistake();
    }
  }

  _fireAt(enemy) {
    this.stats.correct++;
    enemy.typedIndex++;
    this.sfx.shot();
    this.soldier.fire();
    this.particles.muzzle(this.soldier.muzzleX, this.soldier.muzzleY);
    this.bullets.push(new Bullet(this.soldier.muzzleX, this.soldier.muzzleY, enemy.aimX, enemy.aimY));
    if (enemy.typedIndex >= enemy.word.length) this._killEnemy(enemy);
    else this.hud.setWord(enemy.word, enemy.typedIndex);
  }

  _mistake() {
    this.stats.errors++;
    this.streak = 0;
    this.sfx.error();
    this.hud.flashError();
    this.hud.setStreak(0);
    if (this.target) this.hud.setWord(this.target.word, this.target.typedIndex);
  }

  _killEnemy(enemy) {
    enemy.dead = true;
    releaseWord(enemy.word);
    if (this.target === enemy) {
      this.target = null;
      this.hud.setWord(null, 0);
    }

    this.streak++;
    this.kills++;
    this.maxStreak = Math.max(this.maxStreak, this.streak);

    const mult = 1 + Math.min(this.streak - 1, 20) * 0.1;
    const gained = Math.round(enemy.def.score * mult * this.diff.scoreMul);
    this.score += gained;

    this.particles.explosion(enemy.x, enemy.centerY, enemy.type === 'heavy');
    this.particles.text(enemy.x, enemy.aimY - 26, `+${gained}`);
    this.shake = Math.min(14, this.shake + 5);
    this.sfx.kill();

    this.hud.setScore(this.score);
    this.hud.setStreak(this.streak);
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  // ------------------------------------------------------------- integrity

  /** @returns true when the game is over. */
  _enemyBreached(enemy) {
    releaseWord(enemy.word);
    if (this.target === enemy) {
      this.target = null;
      this.hud.setWord(null, 0);
    }

    this.health = Math.max(0, this.health - enemy.def.dmg);
    this.waveLeaked = true;
    this.hud.setHealth(this.health / this.diff.health);

    this.particles.explosion(enemy.x, enemy.centerY, true);
    this.particles.explosion(DEFENSE_X + 20, enemy.centerY, true);
    this.shake = Math.min(22, this.shake + 12);
    this.sfx.leak();
    this.hud.flashDamage();
    this.streak = 0;
    this.hud.setStreak(0);

    if (this.health <= 0) {
      this._endGame();
      return true;
    }
    return false;
  }

  // ------------------------------------------------------------- statistics

  get elapsedMinutes() {
    return Math.max(this.time, 1) / 60;
  }

  _wpm() {
    return Math.round(this.stats.correct / 5 / this.elapsedMinutes);
  }

  _accuracy() {
    const t = this.stats.total;
    return t === 0 ? 100 : Math.round((this.stats.correct / t) * 100);
  }

  _endGame() {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.raf);

    const stats = {
      difficulty: this.difficultyId,
      score: this.score,
      wpm: this._wpm(),
      accuracy: this._accuracy(),
      wave: this.waveNum,
      kills: this.kills,
      maxStreak: this.maxStreak,
      time: this.time,
    };

    this.hud.setStats(stats.wpm, stats.accuracy);
    this.sfx.over();
    this.onGameOver(stats);
  }

  // ------------------------------------------------------------------ draw

  draw() {
    const ctx = this.ctx;
    ctx.setTransform(this.renderScale, 0, 0, this.renderScale, 0, 0);

    if (this.shake > 0.1) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    drawBackground(ctx, this.time);
    drawDefenseLine(ctx, this.time);

    const sorted = [...this.enemies].sort((a, b) => a.y - b.y);
    Enemy.labelRects.length = 0; // per-frame label overlap registry
    for (const en of sorted) en.draw(ctx, en === this.target);

    for (const b of this.bullets) b.draw(ctx);

    this.soldier.draw(ctx, this.time, this.target);
    this.particles.draw(ctx);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }
}
