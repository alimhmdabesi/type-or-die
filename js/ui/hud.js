/**
 * HUD adapter — the only bridge between engine events and the DOM.
 * All elements are cached once; updates are cheap and idempotent.
 */

import { clamp } from '../utils/helpers.js';

const $ = (id) => document.getElementById(id);

export class HUD {
  constructor() {
    this.root = $('hud');
    this.healthFill = $('health-fill');
    this.scoreEl = $('score');
    this.streakEl = $('streak');
    this.waveEl = $('wave');
    this.wpmEl = $('wpm');
    this.accEl = $('acc');
    this.wordHint = $('word-hint');
    this.wordLetters = $('word-letters');
    this.wordDisplay = $('word-display');
    this.bannerEl = $('banner');
    this.bannerTitle = $('banner-title');
    this.bannerSub = $('banner-sub');
    this.damageFx = $('fx-damage');
    this.toastEl = $('toast');

    this.bannerTO = null;
    this.toastTO = null;
  }

  show(visible) {
    this.root.classList.toggle('hidden', !visible);
  }

  setHealth(frac) {
    const f = clamp(frac, 0, 1);
    this.healthFill.style.width = `${f * 100}%`;
    this.healthFill.classList.toggle('low', f < 0.3);
  }

  setScore(score) {
    this.scoreEl.textContent = score.toLocaleString('en-US');
  }

  setStreak(streak) {
    const mult = (1 + Math.min(streak - 1, 20) * 0.1);
    const shown = Math.max(mult, 1).toFixed(1);
    this.streakEl.textContent = `x${shown}`;
    this.streakEl.classList.toggle('hot', streak >= 5);
  }

  setWave(wave) {
    this.waveEl.textContent = String(wave).padStart(2, '0');
  }

  setStats(wpm, acc) {
    this.wpmEl.textContent = String(Math.max(0, wpm));
    this.accEl.textContent = `${clamp(acc, 0, 100)}%`;
  }

  /**
   * Render the active target word.
   * word === null clears the display and shows the idle hint.
   */
  setWord(word, typedIndex) {
    if (!word) {
      this.wordHint.classList.remove('hidden');
      this.wordLetters.innerHTML = '';
      this.wordDisplay.classList.remove('locked');
      return;
    }
    this.wordHint.classList.add('hidden');
    this.wordDisplay.classList.add('locked');

    const frag = document.createDocumentFragment();
    for (let i = 0; i < word.length; i++) {
      const span = document.createElement('span');
      span.textContent = word[i];
      if (i < typedIndex) span.className = 'typed';
      else if (i === typedIndex) span.className = 'next';
      else span.className = 'todo';
      frag.appendChild(span);
    }
    this.wordLetters.innerHTML = '';
    this.wordLetters.appendChild(frag);
  }

  flashError() {
    if (this.wordDisplay.animate) {
      this.wordDisplay.animate(
        [
          { transform: 'translateX(0)', borderColor: 'rgba(229,72,77,0.9)' },
          { transform: 'translateX(-7px)' },
          { transform: 'translateX(6px)' },
          { transform: 'translateX(-3px)' },
          { transform: 'translateX(0)' },
        ],
        { duration: 260 }
      );
    }
  }

  flashDamage() {
    if (this.damageFx.animate) {
      this.damageFx.getAnimations().forEach((a) => a.cancel());
      this.damageFx.animate(
        [
          { opacity: 0 },
          { opacity: 0.6, offset: 0.15 },
          { opacity: 0 },
        ],
        { duration: 520 }
      );
    }
  }

  /** Big center-of-screen wave announcement. */
  banner(title, sub) {
    this.bannerTitle.textContent = title;
    this.bannerSub.textContent = sub;
    this.bannerEl.classList.add('show');
    clearTimeout(this.bannerTO);
    this.bannerTO = setTimeout(() => this.bannerEl.classList.remove('show'), 1900);
  }

  toast(message) {
    this.toastEl.textContent = message;
    this.toastEl.classList.add('show');
    clearTimeout(this.toastTO);
    this.toastTO = setTimeout(() => this.toastEl.classList.remove('show'), 2200);
  }
}
