const listeners = new Set();
let route = 'home';

export const router = {
  init() {
    window.addEventListener('hashchange', () => {
      route = location.hash.replace('#', '') || 'home';
      listeners.forEach((fn) => fn(route));
    });
    if (!location.hash) location.hash = '#home';
    route = location.hash.replace('#', '') || 'home';
  },
  go(next) { location.hash = `#${next}`; },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  current: () => route,
};
