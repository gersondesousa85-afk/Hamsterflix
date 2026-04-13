export const CONFIG = {
  REMOTE_SOURCE_URL: 'https://snippet.host/aifzzq/raw',
  PROMO_LINK: 'https://omg10.com/4/8725938',
  ENABLE_PROMO: true,
  REQUEST_TIMEOUT_MS: 4500,
};

export const safeText = (v = '') => String(v).replace(/[<>]/g, '');
export const slugify = (v = '') => safeText(v).toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
export const normalizeKey = (item) => `${slugify(item.type || 'item')}-${slugify(item.id || item.title || '')}`;
export const debounce = (fn, wait = 280) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
};
export const fetchWithTimeout = async (url, opt = {}, timeout = CONFIG.REQUEST_TIMEOUT_MS) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    return await fetch(url, { ...opt, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};
export const sortBy = (arr, fn) => [...arr].sort((a, b) => fn(a) > fn(b) ? 1 : -1);
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
