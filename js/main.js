import { getServers, evaluateServer, getCatalog } from './api.js';
import { storage } from './storage.js';
import { router } from './router.js';
import { state } from './state.js';
import { ui } from './ui.js';

const allItems = () => [...state.catalog.highlights, ...state.catalog.movies, ...state.catalog.series, ...state.catalog.tv];

function findItem(id, type) {
  return allItems().find((x) => x.id === id && x.type === type) || storage.getHistory().find((x) => x.id === id) || storage.getContinueWatching().find((x) => x.id === id);
}

async function selectBestServer() {
  const metrics = await Promise.all(state.servers.map((s) => evaluateServer(s)));
  metrics.forEach((m) => (state.serverMetrics[m.id] = m));
  const sorted = [...state.servers].sort((a, b) => (state.serverMetrics[b.id]?.score || -999) - (state.serverMetrics[a.id]?.score || -999));
  return sorted[0] || state.servers[0];
}

async function loadServer(server) {
  state.activeServer = server;
  storage.setLastServer(server.id);
  state.catalog = await getCatalog(server);
  renderRoute(router.current());
}

function openDetails(id, type) {
  const item = findItem(id, type);
  if (!item) return;
  ui.openDetail(
    item,
    (entry, slot) => {
      storage.pushHistory({ ...entry, server: state.activeServer?.name });
      ui.mountPlayer(entry, slot, (progress) => storage.saveProgress({ ...entry, progress, server: state.activeServer?.name }));
    },
    (entry) => {
      const enabled = storage.toggleFavorite(entry);
      ui.toast(enabled ? 'Adicionado aos favoritos.' : 'Removido dos favoritos.');
    },
    (entry) => {
      if (!entry.downloadUrl) return;
      window.open(entry.downloadUrl, '_blank', 'noopener');
    }
  );
}

function renderRoute(route) {
  state.view = route;
  ui.highlightNav(route);
  if (route === 'home') ui.renderHome(state, openDetails);
  if (route === 'movies') ui.renderCatalog('Catálogo de Filmes', state.catalog.movies, openDetails);
  if (route === 'series') ui.renderCatalog('Catálogo de Séries', state.catalog.series, openDetails);
  if (route === 'tv') ui.renderCatalog('TV ao vivo', state.catalog.tv, openDetails);
  if (route === 'history') ui.renderHistory(openDetails);
  if (route === 'settings') ui.renderSettings(state, async (id) => {
    const selected = state.servers.find((s) => s.id === id);
    if (selected) { await loadServer(selected); ui.toast(`Conectado ao ${selected.name}.`); }
  }, async () => {
    const best = await selectBestServer();
    await loadServer(best);
    ui.toast(`Melhor servidor: ${best.name}.`);
  });
}

async function init() {
  router.init();
  ui.bindNav((r) => router.go(r));
  router.onChange(renderRoute);

  document.getElementById('btnSettings').onclick = () => router.go('settings');
  document.getElementById('btnServer').onclick = () => router.go('settings');
  document.getElementById('btnSearch').onclick = () => {
    const q = prompt('Buscar globalmente:');
    if (!q) return;
    const grouped = {
      movie: allItems().filter((x) => x.type === 'movie' && x.title.toLowerCase().includes(q.toLowerCase())),
      series: allItems().filter((x) => x.type === 'series' && x.title.toLowerCase().includes(q.toLowerCase())),
      tv: allItems().filter((x) => x.type === 'tv' && x.title.toLowerCase().includes(q.toLowerCase())),
    };
    const merged = [...grouped.movie, ...grouped.series, ...grouped.tv];
    if (!merged.length) return ui.toast('Sem resultados.');
    ui.renderCatalog(`Busca: ${q}`, merged, openDetails);
  };

  state.servers = await getServers();
  const last = storage.getLastServer();
  const remembered = state.servers.find((s) => s.id === last);
  const best = remembered || await selectBestServer();
  await loadServer(best);
  ui.showApp();

  // fallback automático leve
  window.addEventListener('offline', async () => {
    const next = (await selectBestServer());
    if (next.id !== state.activeServer?.id) {
      await loadServer(next);
      ui.toast(`Fallback automático para ${next.name}.`);
    }
  });
}

init().catch(() => {
  ui.showApp();
  ui.toast('Falha ao inicializar totalmente. Modo degradado ativo.');
});
