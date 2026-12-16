/**
 * TYPE OR DIE — global configuration & balance constants.
 * All tunable game values live here.
 */

/** Virtual resolution — everything is designed against this 16:9 stage. */
export const VIEW_W = 1280;
export const VIEW_H = 720;

/** Y coordinate of the battlefield horizon (sky above, ground below). */
export const HORIZON_Y = 470;

/** The red perimeter laser — enemies detonate when they cross it. */
export const DEFENSE_X = 225;

/** X position where approaching enemies stop and arm their charge. */
export const STOP_X = 250;

/** Soldier (player) anchor point — feet position. */
export const SOLDIER_X = 140;
export const SOLDIER_Y = 596;

/** Movement lanes for enemies: y = ground line, scale = depth illusion. */
export const LANES = [
  { y: 512, scale: 0.80 },
  { y: 560, scale: 1.00 },
  { y: 612, scale: 1.18 },
];

/** Max simultaneous enemies — keeps typing load fair. */
export const MAX_ON_SCREEN = 7;

/** Tracer bullet speed, px/s. */
export const BULLET_SPEED = 1700;

/** Order used for score tables / difficulty menus. */
export const DIFF_IDS = ['recruit', 'soldier', 'veteran', 'nightmare'];

/**
 * Difficulty presets.
 * speedMul  — multiplies enemy base speed
 * speedCap  — ceiling for the wave-based speed ramp
 * spawnBase — seconds between spawns early on (shrinks per wave)
 * waveSize  — scales enemies per wave
 * health    — player integrity
 * scoreMul  — global score multiplier for this difficulty
 */
export const DIFFICULTIES = {
  recruit: {
    id: 'recruit',
    label: 'RECRUIT',
    tag: 'BASIC TRAINING',
    danger: 1,
    speedMul: 0.80,
    speedCap: 1.80,
    spawnBase: 2.6,
    waveSize: 0.8,
    health: 120,
    scoreMul: 1.0,
    desc: 'Short words. Slow hostiles. Forgiving drills.',
  },
  soldier: {
    id: 'soldier',
    label: 'SOLDIER',
    tag: 'STANDARD DEPLOYMENT',
    danger: 2,
    speedMul: 1.00,
    speedCap: 2.20,
    spawnBase: 2.0,
    waveSize: 1.0,
    health: 100,
    scoreMul: 1.5,
    desc: 'Standard word pool and enemy pressure.',
  },
  veteran: {
    id: 'veteran',
    label: 'VETERAN',
    tag: 'FRONTLINE DUTY',
    danger: 3,
    speedMul: 1.20,
    speedCap: 2.60,
    spawnBase: 1.55,
    waveSize: 1.15,
    health: 85,
    scoreMul: 2.0,
    desc: 'Long words. Fast advance. Little margin.',
  },
  nightmare: {
    id: 'nightmare',
    label: 'NIGHTMARE',
    tag: 'NO MERCY',
    danger: 4,
    speedMul: 1.45,
    speedCap: 3.00,
    spawnBase: 1.15,
    waveSize: 1.3,
    health: 70,
    scoreMul: 3.0,
    desc: 'Everything at once. You will not survive.',
  },
};

/**
 * Enemy archetypes.
 * speed — base px/s (multiplied by difficulty & wave ramp)
 * dmg   — integrity lost when it breaches the perimeter
 * score — base score before streak/difficulty multipliers
 * w/h   — body footprint used for labels and target brackets
 */
export const ENEMY_TYPES = {
  scout: { speed: 85, dmg: 8, score: 50, w: 30, h: 46, body: '#8fa464', dark: '#5a6a42' },
  grunt: { speed: 62, dmg: 14, score: 90, w: 40, h: 58, body: '#7d8f58', dark: '#4a5535' },
  heavy: { speed: 44, dmg: 22, score: 160, w: 62, h: 74, body: '#6b7a4f', dark: '#404a2c' },
};

/** App / storage version tags. */
export const APP_VERSION = '1.0.0';
