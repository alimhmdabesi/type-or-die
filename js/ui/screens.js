/**
 * Screens — DOM overlay manager for the menu, pause, game-over
 * and high-score screens. Receives an app-level handler object
 * and never talks to the engine directly.
 */

import { escapeHtml, formatTime } from '../utils/helpers.js';
import {
  getScores, addScore, clearAllScores, qualifies,
} from './highscores.js';

const $ = (id) => document.getElementById(id);

export class Screens {
  /**
   * @param {object} h — app handlers:
   *   onStart(diffId), onOpenScores(from), onResume(), onRestart(),
   *   onQuit(), onScoresBack(), onToggleSound(), onToast(msg),
   *   lastDifficulty, sfx
   */
  constructor(h) {
    this.h = h;
    this.screens = {
      menu: $('screen-menu'),
      pause: $('screen-pause'),
      gameover: $('screen-gameover'),
      scores: $('screen-scores'),
    };
    this.current = 'menu';
    this.scoresTab = h.lastDifficulty || 'soldier';
    this.scoresReturn = 'menu';
    this.clearArmed = false;
    this.savedThisRound = false;

    this._bind();
    this.show('menu');
  }

  // ------------------------------------------------------------ switching

  show(name) {
    for (const key of Object.keys(this.screens)) {
      this.screens[key].classList.toggle('hidden', key !== name);
    }
    this.current = name;
  }

  // -------------------------------------------------------------- bindings

  _bind() {
    // Menu — difficulty launchers
    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => this.h.onStart(btn.dataset.diff));
    });
    $('btn-scores-menu').addEventListener('click', () => {
      this.h.sfx.ui();
      this.scoresReturn = 'menu';
      this.renderScores(this.scoresTab);
      this.show('scores');
    });
    $('btn-sound-menu').addEventListener('click', () => this.h.onToggleSound());

    // Pause
    $('btn-resume').addEventListener('click', () => this.h.onResume());
    $('btn-restart').addEventListener('click', () => this.h.onRestart());
    $('btn-quit').addEventListener('click', () => this.h.onQuit());
    $('btn-sound-pause').addEventListener('click', () => this.h.onToggleSound());

    // Game over
    $('btn-redeploy').addEventListener('click', () => this.h.onRestart());
    $('btn-gomenu').addEventListener('click', () => this.h.onQuit());
    $('btn-goscores').addEventListener('click', () => {
      this.h.sfx.ui();
      this.scoresReturn = 'gameover';
      this.renderScores(this.scoresTab);
      this.show('scores');
    });
    $('btn-save-score').addEventListener('click', () => this._saveScore());
    $('go-name').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this._saveScore();
      }
    });

    // Scores
    document.querySelectorAll('#scores-tabs .tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.h.sfx.ui();
        this.scoresTab = btn.dataset.diff;
        this.renderScores(this.scoresTab);
      });
    });
    $('btn-scores-back').addEventListener('click', () => this.h.onScoresBack());
    $('btn-clear-scores').addEventListener('click', () => this._clearScores());
  }

  // ------------------------------------------------------------ game over

  renderGameOver(stats) {
    this.savedThisRound = false;
    this.goStats = stats;

    $('go-score').textContent = stats.score.toLocaleString('en-US');
    $('go-wpm').textContent = String(stats.wpm);
    $('go-acc').textContent = `${stats.accuracy}%`;
    $('go-wave').textContent = String(stats.wave).padStart(2, '0');
    $('go-kills').textContent = String(stats.kills);
    $('go-streak').textContent = String(stats.maxStreak);
    $('go-time').textContent = formatTime(stats.time);

    const makesCut = qualifies(stats.difficulty, stats.score);
    const badge = $('go-record');
    const saveArea = $('go-save-area');
    const input = $('go-name');
    const saveBtn = $('btn-save-score');

    badge.classList.toggle('hidden', !makesCut);
    saveArea.classList.remove('hidden');
    input.disabled = !makesCut;
    saveBtn.disabled = !makesCut;
    saveArea.classList.toggle('locked', !makesCut);

    if (makesCut) {
      const list = getScores(stats.difficulty);
      badge.textContent = list.length === 0 || stats.score > list[0].score
        ? 'NEW HIGH SCORE'
        : 'TOP 10 ENTRY';
      input.value = this.h.lastName || '';
      input.placeholder = 'SOLDIER';
      this.h.syncSaveLabels(saveArea);
    } else {
      input.value = '';
      this.h.syncSaveLabels(saveArea, 'SCORE BELOW TOP 10 — TRAIN HARDER');
    }

    // Focus the callsign field for immediate typing (desktop).
    if (makesCut) setTimeout(() => input.focus(), 60);

    this.scoresTab = stats.difficulty;
    this._renderMiniTable(stats.difficulty);
  }

  _saveScore() {
    if (this.savedThisRound || !this.goStats) return;
    const input = $('go-name');
    const raw = (input.value || '').trim().toUpperCase();
    const name = (raw || 'SOLDIER').slice(0, 12).replace(/[<>&"']/g, '');
    const stats = this.goStats;

    const rank = addScore(stats.difficulty, {
      name,
      score: stats.score,
      wpm: stats.wpm,
      acc: stats.accuracy,
      wave: stats.wave,
      kills: stats.kills,
      streak: stats.maxStreak,
      date: new Date().toISOString().slice(0, 10),
    });

    this.savedThisRound = true;
    this.h.lastName = name;
    this.h.sfx.save();

    if (rank >= 0) {
      this.h.onToast(`SCORE LOGGED — RANK #${rank + 1}`);
    } else {
      this.h.onToast('SCORE LOGGED');
    }

    const saveArea = $('go-save-area');
    this.h.syncSaveLabels(saveArea, `RECORDED — RANK #${rank + 1}`);
    $('btn-save-score').disabled = true;
    input.disabled = true;
    this._renderMiniTable(stats.difficulty);
  }

  _renderMiniTable(difficulty) {
    const rows = getScores(difficulty).slice(0, 5);
    const el = $('go-table');
    if (!rows.length) {
      el.innerHTML = '<p class="empty-row">NO RECORDS ON FILE — BE THE FIRST</p>';
      return;
    }
    el.innerHTML = rows.map((r, i) => (
      `<div class="mini-row${i === 0 ? ' first' : ''}">
        <span class="mini-rank">${String(i + 1).padStart(2, '0')}</span>
        <span class="mini-name">${escapeHtml(r.name)}</span>
        <span class="mini-score">${r.score.toLocaleString('en-US')}</span>
        <span class="mini-wpm">${r.wpm} WPM</span>
      </div>`
    )).join('');
  }

  // ---------------------------------------------------------------- scores

  renderScores(difficulty) {
    this.scoresTab = difficulty;
    document.querySelectorAll('#scores-tabs .tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.diff === difficulty);
      btn.classList.toggle('best', this.h.bestScore(btn.dataset.diff) > 0);
    });

    const list = getScores(difficulty);
    const el = $('scores-table');
    if (!list.length) {
      el.innerHTML = `<p class="empty-row">NO RECORDS ON FILE — BE THE FIRST</p>`;
      return;
    }
    const header =
      '<div class="srow shead"><span>#</span><span>CALLSIGN</span><span>SCORE</span><span>WPM</span><span>ACC</span><span>WAVE</span><span>DATE</span></div>';
    const rows = list.map((r, i) => (
      `<div class="srow${i === 0 ? ' first' : ''}">
        <span>${String(i + 1).padStart(2, '0')}</span>
        <span class="sname">${escapeHtml(r.name)}</span>
        <span class="sscore">${r.score.toLocaleString('en-US')}</span>
        <span>${r.wpm}</span>
        <span>${r.acc}%</span>
        <span>${String(r.wave).padStart(2, '0')}</span>
        <span class="sdate">${escapeHtml(r.date || '')}</span>
      </div>`
    )).join('');
    el.innerHTML = header + rows;
  }

  _clearScores() {
    if (!this.clearArmed) {
      this.clearArmed = true;
      $('btn-clear-scores').textContent = 'CONFIRM WIPE?';
      $('btn-clear-scores').classList.add('danger');
      setTimeout(() => this._resetClearButton(), 3000);
      return;
    }
    clearAllScores();
    this.h.onToast('ALL RECORDS WIPED');
    this.h.sfx.ui();
    this.renderScores(this.scoresTab);
    this._resetClearButton();
  }

  _resetClearButton() {
    this.clearArmed = false;
    $('btn-clear-scores').textContent = 'WIPE RECORDS';
    $('btn-clear-scores').classList.remove('danger');
  }

  // ----------------------------------------------------------------- misc

  /** Keep every sound toggle button in sync. */
  syncSound(muted) {
    const label = muted ? 'SOUND: OFF' : 'SOUND: ON';
    $('btn-sound-menu').textContent = label;
    $('btn-sound-pause').textContent = label;
    $('btn-mute-hud').classList.toggle('muted', muted);
  }
}
