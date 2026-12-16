/**
 * Local high scores — a top-10 table per difficulty, persisted in
 * localStorage with an in-memory fallback for locked-down browsers.
 */

import { storage } from '../utils/storage.js';
import { DIFF_IDS } from '../config.js';

const KEY = 'tod_scores_v1';
const MAX_ENTRIES = 10;

export function getScores(difficulty) {
  const all = storage.get(KEY, {});
  const list = all && Array.isArray(all[difficulty]) ? all[difficulty] : [];
  return list.filter((e) => e && typeof e.score === 'number');
}

export function qualifies(difficulty, score) {
  if (!(score > 0)) return false;
  const list = getScores(difficulty);
  return list.length < MAX_ENTRIES || score > list[list.length - 1].score;
}

/**
 * Insert an entry. Returns the 0-based rank, or -1 when it did
 * not make the cut (e.g. a stale double-save).
 */
export function addScore(difficulty, entry) {
  const all = storage.get(KEY, {});
  const list = getScores(difficulty);
  list.push(entry);
  list.sort((a, b) => b.score - a.score);
  const trimmed = list.slice(0, MAX_ENTRIES);
  all[difficulty] = trimmed;
  storage.set(KEY, all);
  return trimmed.indexOf(entry);
}

export function clearAllScores() {
  storage.set(KEY, {});
}

export { DIFF_IDS, MAX_ENTRIES };
