/**
 * Safe localStorage wrapper.
 * Falls back to an in-memory Map when storage is blocked
 * (private browsing, sandboxed iframes, etc). Never throws.
 */

const memory = new Map();

export const storage = {
  get(key, fallback = null) {
    try {
      const raw = window.localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return memory.has(key) ? memory.get(key) : fallback;
    }
  },

  set(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      memory.set(key, value);
    }
  },

  remove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      memory.delete(key);
    }
  },
};
