import { normalizeKey } from './utils.js';

const KEY = {
  server: 'hf:lastServer',
  history: 'hf:history',
  continueWatching: 'hf:continueWatching',
  favorites: 'hf:favorites',
  cache: 'hf:catalogCache',
};

const read = (k, fallback) => {
  try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
};
const write = (k, v) => localStorage.setItem(k, JSON.stringify(v));

export const storage = {
  getLastServer: () => read(KEY.server, null),
  setLastServer: (serverId) => write(KEY.server, serverId),
  getHistory: () => read(KEY.history, []),
  clearHistory: () => write(KEY.history, []),
  pushHistory: (entry) => {
    const key = normalizeKey(entry);
    const curr = read(KEY.history, []).filter((x) => normalizeKey(x) !== key);
    curr.unshift({ ...entry, timestamp: Date.now() });
    write(KEY.history, curr.slice(0, 220));
  },
  getContinueWatching: () => read(KEY.continueWatching, []),
  saveProgress: (entry) => {
    const key = normalizeKey(entry);
    const curr = read(KEY.continueWatching, []).filter((x) => normalizeKey(x) !== key);
    if (entry.progress > 0.01 && entry.progress < 0.98) curr.unshift({ ...entry, updatedAt: Date.now() });
    write(KEY.continueWatching, curr.slice(0, 100));
  },
  getFavorites: () => read(KEY.favorites, {}),
  toggleFavorite: (item) => {
    const key = normalizeKey(item);
    const curr = read(KEY.favorites, {});
    curr[key] ? delete curr[key] : (curr[key] = { ...item, savedAt: Date.now() });
    write(KEY.favorites, curr);
    return Boolean(curr[key]);
  },
  hasFavorite: (item) => Boolean(read(KEY.favorites, {})[normalizeKey(item)]),
  getCatalogCache: () => read(KEY.cache, {}),
  setCatalogCache: (serverId, data) => {
    const c = read(KEY.cache, {});
    c[serverId] = { ts: Date.now(), data };
    write(KEY.cache, c);
  },
};
