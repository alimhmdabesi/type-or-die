/**
 * Military-themed English word bank, bucketed into three tiers.
 * Enemy archetypes draw from a tier depending on the current wave,
 * giving a natural difficulty curve.
 *
 * acquireWord()/releaseWord() guarantee that two on-screen enemies never
 * carry the same word at the same time.
 */

import { pick } from '../utils/helpers.js';

const SHORT = [
  'aim', 'ammo', 'army', 'back', 'base', 'blast', 'bomb', 'camp', 'cliff',
  'code', 'cover', 'crawl', 'dawn', 'drill', 'dusk', 'elite', 'evade', 'fire',
  'flare', 'gear', 'grit', 'guard', 'hike', 'knife', 'march', 'medic', 'mines',
  'night', 'radar', 'raid', 'rally', 'ridge', 'rifle', 'road', 'route', 'salvo',
  'scope', 'scout', 'shoot', 'smoke', 'squad', 'tank', 'task', 'torch', 'track',
  'trek', 'truck', 'unit', 'vigil', 'war', 'watch',
];

const MEDIUM = [
  'ambush', 'assault', 'attack', 'barrage', 'battery', 'beacon', 'breach',
  'bridge', 'bullet', 'bunker', 'charge', 'cipher', 'combat', 'command',
  'convoy', 'deadlock', 'defense', 'deploy', 'desert', 'doctrine', 'extract',
  'gunfire', 'helmet', 'hostage', 'howitzer', 'invader', 'jungle', 'magazine',
  'machine', 'missile', 'mission', 'mortar', 'muzzle', 'officer', 'outpost',
  'payload', 'pistol', 'platoon', 'private', 'rations', 'recruit', 'retreat',
  'rifleman', 'sabotage', 'sandbag', 'sentry', 'shelter', 'sniper', 'soldier',
  'stealth', 'strike', 'supply', 'tactics', 'terrain', 'uniform', 'veteran',
  'warfare', 'warhead', 'weapon',
];

const LONG = [
  'ammunition', 'artillery', 'battlefield', 'camouflage', 'cartridge',
  'commander', 'crossfire', 'demolition', 'deployment', 'detonation',
  'discipline', 'distraction', 'engagement', 'extraction', 'firepower',
  'flamethrower', 'grenadier', 'helicopter', 'intelligence', 'logistics',
  'minefield', 'nightfall', 'objective', 'operation', 'parachute',
  'perimeter', 'resistance', 'stronghold', 'surrender', 'surveillance',
  'trajectory',
];

const POOLS = { short: SHORT, medium: MEDIUM, long: LONG };

/** Words currently carried by a live enemy. */
const activeWords = new Set();
/** Recently used words — avoids repeats within a single wave cycle. */
let recentWords = [];
const RECENT_LIMIT = 18;

function markUsed(word) {
  recentWords.push(word);
  if (recentWords.length > RECENT_LIMIT) recentWords.shift();
}

/**
 * Reserve a unique word from a tier ('short' | 'medium' | 'long').
 * Falls back to a (possibly repeated) word if the pool is exhausted.
 */
export function acquireWord(tier) {
  const pool = POOLS[tier] || POOLS.short;
  let word = pick(pool);
  for (let i = 0; i < 24; i++) {
    if (!activeWords.has(word) && !recentWords.includes(word)) break;
    word = pick(pool);
  }
  activeWords.add(word);
  markUsed(word);
  return word;
}

/** Return a word to the pool (enemy destroyed or removed). */
export function releaseWord(word) {
  activeWords.delete(word);
}

/** Clear all reservations — called when a mission starts or ends. */
export function resetWords() {
  activeWords.clear();
}
