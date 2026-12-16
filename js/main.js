/**
 * TYPE OR DIE — application entry point.
 *
 * Owns the app state machine (menu / playing / paused / gameover / scores),
 * canvas viewport scaling, global input routing and the idle menu scene.
 */

import {
  VIEW_W, VIEW_H, DIFFICULTIES, APP_VERSION,
} from './config.js';
import { Engine } from './game/engine.js';
import { Soldier } from './game/soldier.js';
import { drawBackground, drawDefenseLine } from './game/background.js';
import { SFX } from './audio/sfx.js';
import { HUD } from './ui/hud.js';
import { Screens } from './ui/screens.js';
import { getScores } from './ui/highscores.js';
import { storage } from './utils/storage.js';
import { isTouchDevice } from './utils/helpers.js';

const PLAYER_KEY = 'tod_player_v1';

class App {
  constructor() {
    this.canvas = document.getElementById('game');
    this.ctx = this.canvas.getContext('2d');
    this.stage = document.getElementById('stage');

    this.sfx = new SFX();
    this.hud = new HUD();
    this.engine = null;

    this.state = 'menu';
    this.lastDifficulty = 'soldier';
    this.lastName = storage.get(PLAYER_KEY, { name: '' }).name || '';
    this.scoresReturn = 'menu';
    this.renderScale = 1;
    this.idleTime = 0;
    this.idleLast = performance.now();
    this.idleSoldier = new Soldier();

    this.screens = new Screens({
      lastDifficulty: this.lastDifficulty,
      sfx: this.sfx,
      lastName: this.lastName,
      bestScore: (diff) => {
        const list = getScores(diff);
        return list.length ? list[0].score : 0;
      },
      onStart: (diff) => this.startGame(diff),
      onResume: () => this.resume(),
      onRestart: () => this.startGame(this.lastDifficulty),
      onQuit: () => this.quitToMenu(),
      onScoresBack: () => this.scoresBack(),
      onToggleSound: () => this.toggleSound(),
      onToast: (msg) => this.hud.toast(msg),
      syncSaveLabels: (area, text) => this.syncSaveLabels(area, text),
    });

    document.getElementById('menu-version').textContent = `v${APP_VERSION}`;

    this._resize = this._resize.bind(this);
    this._onKey = this._onKey.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._idleLoop = this._idleLoop.bind(this);

    this._bindEvents();
    this._resize();
    this.screens.syncSound(this.sfx.muted);
    this._syncTouchHint();
    requestAnimationFrame(this._idleLoop);
  }

  // ------------------------------------------------------------- lifecycle

  startGame(difficultyId) {
    if (!DIFFICULTIES[difficultyId]) difficultyId = 'soldier';
    this.lastDifficulty = difficultyId;
    this.sfx.ensure();
    this.sfx.ui();

    if (this.engine) {
      this.engine.destroy();
      this.engine = null;
    }

    this.hud.show(false);
    this.screens.show(null);

    this.engine = new Engine({
      canvas: this.canvas,
      sfx: this.sfx,
      hud: this.hud,
      onGameOver: (stats) => this.gameOver(stats),
    });
    this.engine.setRenderScale(this.renderScale);
    this.engine.start(difficultyId);
    this.state = 'playing';
  }

  gameOver(stats) {
    this.state = 'gameover';
    this.lastStats = stats;
    this.hud.show(false);
    this.screens.renderGameOver(stats);
    this.screens.show('gameover');
  }

  pause() {
    if (this.state !== 'playing' || !this.engine) return;
    this.engine.pause();
    this.state = 'paused';
    this.screens.show('pause');
  }

  resume() {
    if (this.state !== 'paused' || !this.engine) return;
    this.sfx.ui();
    this.screens.show(null);
    this.engine.resume();
    this.state = 'playing';
  }

  quitToMenu() {
    this.sfx.ui();
    if (this.engine) {
      this.engine.destroy();
      this.engine = null;
    }
    this.hud.show(false);
    this.state = 'menu';
    this.screens.show('menu');
  }

  scoresBack() {
    this.sfx.ui();
    const target = this.screens.scoresReturn === 'gameover' && this.lastStats
      ? 'gameover'
      : 'menu';
    this.screens.show(target);
    this.state = target === 'gameover' ? 'gameover' : 'menu';
  }

  toggleSound() {
    this.sfx.ensure();
    this.sfx.setMuted(!this.sfx.muted);
    this.screens.syncSound(this.sfx.muted);
    this.hud.toast(this.sfx.muted ? 'SOUND OFF' : 'SOUND ON');
    if (!this.sfx.muted) this.sfx.ui();
  }

  syncSaveLabels(area, text) {
    const label = area.querySelector('.save-status');
    if (label) label.textContent = text || 'ENTER CALLSIGN TO LOG YOUR SCORE';
  }

  // ----------------------------------------------------------------- input

  _bindEvents() {
    window.addEventListener('resize', this._resize);
    window.addEventListener('orientationchange', this._resize);
    window.addEventListener('keydown', this._onKey);
    window.addEventListener('pointerdown', this._onPointerDown);

    // Auto-pause when the tab loses focus.
    window.addEventListener('blur', () => {
      if (this.state === 'playing') this.pause();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.pause();
    });

    document.getElementById('btn-pause').addEventListener('click', () => {
      this.sfx.ui();
      this.pause();
    });
    document.getElementById('btn-mute-hud').addEventListener('click', () => this.toggleSound());

    // Mobile: tap the stage to summon the virtual keyboard.
    const mobileInput = document.getElementById('mobile-input');
    this.mobileInput = mobileInput;
    mobileInput.addEventListener('input', () => {
      const value = mobileInput.value;
      mobileInput.value = '';
      if (this.state === 'playing' && this.engine) {
        for (const ch of value.toLowerCase()) this.engine.inputChar(ch);
      }
    });
    mobileInput.addEventListener('blur', () => {
      if (this.state === 'playing' && isTouchDevice()) {
        setTimeout(() => mobileInput.focus({ preventScroll: true }), 10);
      }
    });
  }

  _onPointerDown(e) {
    this.sfx.ensure();
    if (e.pointerType === 'touch' && this.state === 'playing') {
      this.mobileInput.focus({ preventScroll: true });
    }
  }

  _onKey(e) {
    const tag = e.target && e.target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return; // typing a callsign

    this.sfx.ensure();

    if (e.key === 'Escape') {
      if (this.state === 'playing') this.pause();
      else if (this.state === 'paused') this.resume();
      else if (this.state === 'scores') this.scoresBack();
      e.preventDefault();
      return;
    }

    if ((e.key === 'p' || e.key === 'P') && (this.state === 'playing' || this.state === 'paused')) {
      // Never steal "p" when it is a letter the player needs to type
      // (e.g. an enemy word like "reconnaissance patrol"). Route it to
      // the engine instead; pausing stays available via Escape or the HUD button.
      if (this.state === 'playing' && this.engine && this.engine.expectsChar('p')) {
        if (this.engine.handleKey(e.key)) e.preventDefault();
        return;
      }
      if (this.state === 'playing') this.pause();
      else this.resume();
      return;
    }

    if (this.state === 'playing' && this.engine) {
      if (this.engine.handleKey(e.key)) e.preventDefault();
    }
  }

  // -------------------------------------------------------------- viewport

  _resize() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = Math.min(vw / VIEW_W, vh / VIEW_H);
    const w = Math.max(320, Math.round(VIEW_W * scale));
    const h = Math.round(VIEW_H * (w / VIEW_W));

    this.stage.style.width = `${w}px`;
    this.stage.style.height = `${h}px`;
    this.stage.style.setProperty('--u', String(w / VIEW_W));

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.renderScale = this.canvas.width / VIEW_W;

    if (this.engine) this.engine.setRenderScale(this.renderScale);
  }

  // ----------------------------------------------------------- idle attract

  /** Renders a live battlefield behind the menu when no engine is running. */
  _idleLoop(t) {
    if (this.engine && this.engine.running) {
      this.idleLast = t;
      requestAnimationFrame(this._idleLoop);
      return;
    }
    const dt = Math.min((t - this.idleLast) / 1000, 0.05);
    this.idleLast = t;
    this.idleTime += dt;

    this.ctx.setTransform(this.renderScale, 0, 0, this.renderScale, 0, 0);
    drawBackground(this.ctx, this.idleTime);
    drawDefenseLine(this.ctx, this.idleTime);
    this.idleSoldier.update(dt, null);
    this.idleSoldier.draw(this.ctx, this.idleTime, null);
    this.ctx.setTransform(1, 0, 0, 1, 0, 0);

    requestAnimationFrame(this._idleLoop);
  }

  _syncTouchHint() {
    const hint = document.getElementById('touch-hint');
    if (hint && isTouchDevice()) hint.classList.remove('hidden');
  }
}

const app = new App();
window.TYPE_OR_DIE = app; // handy for debugging / automated tests
