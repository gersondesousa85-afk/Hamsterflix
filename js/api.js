import { CONFIG, fetchWithTimeout, safeText } from './utils.js';
import { storage } from './storage.js';

const M3U_HINT = /#EXTM3U|#EXTINF/i;
const MOVIE_HINT = /(filme|movie|cinema|vod)/i;
const SERIES_HINT = /(serie|série|series|episod|novela)/i;

function buildXtreamM3U(raw) {
  const host = raw.server || raw.host || raw.base || '';
  const username = raw.username || raw.user || raw.login;
  const password = raw.password || raw.pass;
  if (!host || !username || !password) return '';
  const base = host.startsWith('http') ? host : `http://${host}`;
  return `${base.replace(/\/$/, '')}/get.php?username=${encodeURIComponent(username)}&password=${encodeURIComponent(password)}&type=m3u_plus&output=ts`;
}

function normalizeServerEntry(entry, index) {
  if (typeof entry === 'string') {
    return { id: `server-${index + 1}`, name: `Servidor ${index + 1}`, endpoint: entry.trim(), raw: entry };
  }

  const endpoint =
    entry.playlist ||
    entry.m3u ||
    entry.url ||
    entry.endpoint ||
    entry.lista ||
    entry.list ||
    buildXtreamM3U(entry);

  return {
    id: `server-${index + 1}`,
    name: `Servidor ${index + 1}`,
    endpoint: (endpoint || '').trim(),
    raw: entry,
  };
}

function extractServerSource(raw) {
  if (Array.isArray(raw)) return raw;
  if (Array.isArray(raw?.servers)) return raw.servers;
  if (Array.isArray(raw?.listas)) return raw.listas;
  if (Array.isArray(raw?.data)) return raw.data;
  if (Array.isArray(raw?.sources)) return raw.sources;
  return [];
}

function parseAttr(line, attr) {
  const match = line.match(new RegExp(`${attr}="([^"]*)"`, 'i'));
  return match ? match[1] : '';
}

function parseM3U(text) {
  const lines = text.split(/\r?\n/);
  const items = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i]?.trim();
    if (!line || !line.startsWith('#EXTINF')) continue;

    const streamUrl = (lines[i + 1] || '').trim();
    if (!streamUrl || streamUrl.startsWith('#')) continue;

    const title = safeText(line.split(',').slice(1).join(',') || `Canal ${items.length + 1}`);
    const category = safeText(parseAttr(line, 'group-title') || 'TV ao vivo');
    const poster = parseAttr(line, 'tvg-logo') || 'https://picsum.photos/300/450?iptv';
    const tvgId = parseAttr(line, 'tvg-id');
    const type = SERIES_HINT.test(category) ? 'series' : MOVIE_HINT.test(category) ? 'movie' : 'tv';

    items.push({
      id: safeText(tvgId || `${type}-${items.length + 1}`),
      type,
      title,
      category,
      poster,
      streamUrl,
      description: `Canal/Linha IPTV da categoria ${category}.`,
      downloadUrl: '',
    });
  }

  return items;
}

function normalizeCatalogFromItems(items) {
  const movies = items.filter((x) => x.type === 'movie');
  const series = items.filter((x) => x.type === 'series');
  const tv = items.filter((x) => x.type === 'tv');
  const highlights = [...tv.slice(0, 12), ...movies.slice(0, 6), ...series.slice(0, 6)].slice(0, 20);
  return { highlights, movies, series, tv };
}

async function fetchRemoteServers() {
  const res = await fetchWithTimeout(CONFIG.REMOTE_SOURCE_URL);
  if (!res.ok) throw new Error(`Erro ao buscar source remoto: ${res.status}`);
  const asText = await res.text();
  const parsed = (() => {
    try {
      return JSON.parse(asText);
    } catch {
      return asText;
    }
  })();

  // Caso raro: o endpoint retorna um M3U direto, tratamos como Servidor 1.
  if (typeof parsed === 'string' && M3U_HINT.test(parsed)) {
    return [{ id: 'server-1', name: 'Servidor 1', endpoint: CONFIG.REMOTE_SOURCE_URL, raw: { type: 'direct-m3u' } }];
  }

  const source = extractServerSource(parsed);
  return source.map(normalizeServerEntry).filter((s) => s.endpoint);
}

export async function getServers() {
  try {
    const servers = await fetchRemoteServers();
    if (!servers.length) throw new Error('Sem listas válidas na API remota.');
    return servers;
  } catch {
    const cached = Object.keys(storage.getCatalogCache() || {});
    return cached.length ? cached.map((id, i) => ({ id, name: `Servidor ${i + 1}`, endpoint: '' })) : [];
  }
}

export async function evaluateServer(server) {
  const start = performance.now();
  try {
    const response = await fetchWithTimeout(server.endpoint, {}, 3500);
    const responseTime = Math.round(performance.now() - start);
    const available = response.ok;
    const contentType = response.headers.get('content-type') || '';
    const catalogSuccess = available && (contentType.includes('mpegurl') || contentType.includes('text') || contentType.includes('json'));
    const score = (available ? 140 : 0) + (catalogSuccess ? 60 : 0) - responseTime;

    return { id: server.id, available, latency: responseTime, responseTime, catalogSuccess, score };
  } catch {
    return { id: server.id, available: false, latency: 9999, responseTime: 9999, catalogSuccess: false, score: -9999 };
  }
}

export async function getCatalog(server) {
  const cacheByServer = storage.getCatalogCache()[server.id];
  if (cacheByServer && Date.now() - cacheByServer.ts < 1000 * 60 * 10) return cacheByServer.data;

  if (!server.endpoint) {
    return cacheByServer?.data || { highlights: [], movies: [], series: [], tv: [] };
  }

  try {
    const response = await fetchWithTimeout(server.endpoint, {}, 7000);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const contentType = response.headers.get('content-type') || '';
    let items = [];

    if (contentType.includes('application/json')) {
      const data = await response.json();
      const rows = Array.isArray(data) ? data : data?.items || data?.channels || data?.data || [];
      items = rows
        .map((it, idx) => ({
          id: safeText(it.id || `channel-${idx + 1}`),
          type: safeText((it.type || 'tv').toLowerCase()),
          title: safeText(it.title || it.name || `Canal ${idx + 1}`),
          category: safeText(it.category || it.group || 'TV ao vivo'),
          poster: it.poster || it.logo || 'https://picsum.photos/300/450?iptv-json',
          streamUrl: it.streamUrl || it.url || it.play || '',
          description: safeText(it.description || ''),
          downloadUrl: it.downloadUrl || '',
        }))
        .filter((x) => x.streamUrl);
    } else {
      const text = await response.text();
      items = parseM3U(text);
    }

    const catalog = normalizeCatalogFromItems(items);
    storage.setCatalogCache(server.id, catalog);
    return catalog;
  } catch {
    return cacheByServer?.data || { highlights: [], movies: [], series: [], tv: [] };
  }
}
