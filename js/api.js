import { CONFIG, fetchWithTimeout, safeText } from './utils.js';
import { storage } from './storage.js';

const demoData = {
  servers: [
    { id: 's1', name: 'Servidor 1', base: 'demo-1' },
    { id: 's2', name: 'Servidor 2', base: 'demo-2' },
  ],
  catalog: {
    highlights: [
      { id: 'm1', type: 'movie', title: 'Nebula 9', category: 'Sci-Fi', poster: 'https://picsum.photos/300/450?1', streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
      { id: 's1e', type: 'series', title: 'Violet Files', category: 'Mistério', poster: 'https://picsum.photos/300/450?2', streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
    ],
    movies: [
      { id: 'm2', type: 'movie', title: 'Shimmer World', category: 'Aventura', poster: 'https://picsum.photos/300/450?3', streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8', downloadUrl: 'https://example.com/file.mp4' },
      { id: 'm3', type: 'movie', title: 'Glass City', category: 'Ação', poster: 'https://picsum.photos/300/450?4', streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
    ],
    series: [
      { id: 's2', type: 'series', title: 'Night Synapse', category: 'Drama', poster: 'https://picsum.photos/300/450?5', streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
    ],
    tv: [
      { id: 't1', type: 'tv', title: 'Aurora News', category: 'Jornalismo', poster: 'https://picsum.photos/300/450?6', streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8' },
    ],
  },
};

const toFriendlyServers = (raw) => {
  const source = Array.isArray(raw) ? raw : raw?.servers || raw?.listas || raw?.data || [];
  return source.map((item, i) => ({
    id: `server-${i + 1}`,
    name: `Servidor ${i + 1}`,
    endpoint: typeof item === 'string' ? item : item.url || item.endpoint || item.base || '',
    raw: item,
  })).filter((s) => s.endpoint);
};

const toInternalCatalog = (raw) => {
  const list = Array.isArray(raw) ? raw : raw?.items || raw?.catalog || [];
  const mapped = list.map((it, i) => ({
    id: safeText(it.id || `${Date.now()}-${i}`),
    type: (it.type || it.kind || 'movie').toLowerCase(),
    title: safeText(it.title || it.name || `Item ${i + 1}`),
    category: safeText(it.category || it.genre || 'Geral'),
    poster: it.poster || it.cover || `https://picsum.photos/300/450?${i + 12}`,
    streamUrl: it.streamUrl || it.url || it.play || '',
    downloadUrl: it.downloadUrl || it.file || '',
    description: safeText(it.description || ''),
  }));
  return {
    highlights: mapped.slice(0, 10),
    movies: mapped.filter((x) => x.type.includes('movie') || x.type.includes('filme')),
    series: mapped.filter((x) => x.type.includes('series') || x.type.includes('série')),
    tv: mapped.filter((x) => x.type.includes('tv') || x.type.includes('channel') || x.type.includes('canal')),
  };
};

export async function getServers() {
  try {
    const res = await fetchWithTimeout(CONFIG.REMOTE_SOURCE_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const raw = await res.json().catch(() => res.text());
    const servers = toFriendlyServers(raw);
    return servers.length ? servers : demoData.servers;
  } catch {
    return demoData.servers;
  }
}

export async function evaluateServer(server) {
  const start = performance.now();
  try {
    const ok = server.endpoint?.startsWith('http')
      ? (await fetchWithTimeout(server.endpoint, {}, 3500)).ok
      : true;
    const responseTime = Math.round(performance.now() - start);
    const score = (ok ? 100 : 0) - responseTime;
    return { id: server.id, available: ok, latency: responseTime, responseTime, catalogSuccess: ok, score };
  } catch {
    return { id: server.id, available: false, latency: 9999, responseTime: 9999, catalogSuccess: false, score: -9999 };
  }
}

export async function getCatalog(server) {
  const cache = storage.getCatalogCache()[server.id];
  if (cache && Date.now() - cache.ts < 1000 * 60 * 5) return cache.data;
  try {
    if (!server.endpoint || !server.endpoint.startsWith('http')) throw new Error('Fallback');
    const res = await fetchWithTimeout(server.endpoint, {}, 5000);
    if (!res.ok) throw new Error('Bad source');
    const raw = await res.json().catch(() => []);
    const data = toInternalCatalog(raw);
    storage.setCatalogCache(server.id, data);
    return data;
  } catch {
    storage.setCatalogCache(server.id, demoData.catalog);
    return demoData.catalog;
  }
}
