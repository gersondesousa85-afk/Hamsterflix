import { storage } from './storage.js';
import { debounce, safeText } from './utils.js';
import { attachPlayer } from './player.js';
import { promotionBlocks, socialLinks } from './promotions.js';

const $ = (s, root = document) => root.querySelector(s);
const card = (item) => `
  <article class="card" data-id="${safeText(item.id)}" data-type="${safeText(item.type)}">
    <span class="badge">${safeText(item.type)}</span>
    <img loading="lazy" src="${safeText(item.poster)}" alt="Capa ${safeText(item.title)}" />
    <div class="card__meta">
      <p class="card__title">${safeText(item.title)}</p>
      <p class="card__subtitle">${safeText(item.category)}</p>
    </div>
  </article>`;

export const ui = {
  toast(msg) {
    const node = document.createElement('div');
    node.className = 'toast';
    node.textContent = msg;
    $('#toastRoot').append(node);
    setTimeout(() => node.remove(), 2800);
  },

  showApp() {
    $('#splash').classList.add('hidden');
    $('#app').classList.remove('hidden');
  },

  bindNav(onRoute) {
    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.addEventListener('click', () => onRoute(btn.dataset.route));
    });
  },

  highlightNav(route) {
    document.querySelectorAll('.nav-item').forEach((el) => el.classList.toggle('active', el.dataset.route === route));
  },

  renderHome(state, onOpen) {
    const promos = promotionBlocks();
    const cont = storage.getContinueWatching();
    const hist = storage.getHistory().slice(0, 20);
    const sections = [
      ['Destaques', state.catalog.highlights],
      ['Filmes', state.catalog.movies],
      ['Séries', state.catalog.series],
      ['Canais ao vivo', state.catalog.tv],
      ['Continuar assistindo', cont],
      ['Histórico recente', hist],
    ];

    $('#view').innerHTML = sections.map(([name, items], idx) => `
      <section>
        <h2 class="section-title">${name}</h2>
        <div class="row" data-row="${idx}">${items.length ? items.map(card).join('') : '<div class="skeleton"></div><div class="skeleton"></div>'}</div>
      </section>
      ${promos[idx] ? `<section class="glass" style="padding:.7rem;border-radius:14px;margin:1rem .2rem;"><strong>${promos[idx].label}</strong> · ${promos[idx].text} <a href="${promos[idx].href}" target="_blank" rel="noopener">Abrir</a></section>` : ''}
    `).join('');

    this.bindCardClicks(onOpen);
  },

  renderCatalog(title, items, onOpen) {
    const categories = [...new Set(items.map((i) => i.category))];
    $('#view').innerHTML = `
      <h2 class="section-title">${title}</h2>
      <div class="toolbar">
        <input id="q" placeholder="Buscar..." aria-label="Buscar" />
        <select id="cat"><option value="">Categorias</option>${categories.map((c) => `<option>${safeText(c)}</option>`).join('')}</select>
        <select id="sort"><option value="az">A-Z</option><option value="za">Z-A</option></select>
      </div>
      <section id="catalog" class="catalog-grid">${items.map(card).join('')}</section>
    `;

    const run = () => {
      const q = $('#q').value.toLowerCase();
      const cat = $('#cat').value;
      const sort = $('#sort').value;
      const filtered = items.filter((x) => (!q || x.title.toLowerCase().includes(q)) && (!cat || x.category === cat));
      filtered.sort((a, b) => sort === 'az' ? a.title.localeCompare(b.title) : b.title.localeCompare(a.title));
      $('#catalog').innerHTML = filtered.length ? filtered.map(card).join('') : '<p>Nenhum resultado.</p>';
      this.bindCardClicks(onOpen);
    };
    $('#q').addEventListener('input', debounce(run, 250));
    $('#cat').addEventListener('change', run);
    $('#sort').addEventListener('change', run);
    this.bindCardClicks(onOpen);
  },

  renderHistory(onOpen) {
    const items = storage.getHistory();
    $('#view').innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <h2 class="section-title">Histórico</h2>
        <button class="btn secondary" id="clearHistory">Limpar</button>
      </div>
      <section class="catalog-grid">${items.length ? items.map(card).join('') : '<p>Sem histórico ainda.</p>'}</section>
    `;
    $('#clearHistory').onclick = () => { storage.clearHistory(); this.renderHistory(onOpen); this.toast('Histórico limpo.'); };
    this.bindCardClicks(onOpen);
  },

  renderSettings(state, onServerSelect, onRetest) {
    const links = socialLinks();
    $('#view').innerHTML = `
      <h2 class="section-title">Configurações</h2>
      <p>Servidor atual: <strong>${safeText(state.activeServer?.name || 'N/A')}</strong></p>
      <div class="actions">
        ${state.servers.map((s) => `<button class="btn secondary server-btn" data-id="${s.id}">${s.name}</button>`).join('')}
        <button id="retest" class="btn">Retestar melhor servidor</button>
      </div>
      <h3 class="section-title">Redes do projeto</h3>
      <div class="actions">${links.map((l) => `<a class="btn secondary" href="${l.href}" target="_blank" rel="noopener">${l.label}</a>`).join('')}</div>
    `;
    document.querySelectorAll('.server-btn').forEach((b) => b.onclick = () => onServerSelect(b.dataset.id));
    $('#retest').onclick = onRetest;
  },

  bindCardClicks(onOpen) {
    document.querySelectorAll('.card').forEach((c) => c.addEventListener('click', () => onOpen(c.dataset.id, c.dataset.type)));
  },

  openDetail(item, onPlay, onFav, onDownload) {
    const root = document.getElementById('modalRoot');
    const fav = storage.hasFavorite(item);
    root.innerHTML = `
      <div class="modal" role="dialog" aria-modal="true">
        <section class="modal__card">
          <button class="btn secondary" id="closeM">Fechar</button>
          <div style="display:grid;grid-template-columns:minmax(120px,190px) 1fr;gap:1rem;margin-top:.8rem;">
            <img src="${safeText(item.poster)}" alt="${safeText(item.title)}" style="width:100%;border-radius:12px;" />
            <div>
              <h2>${safeText(item.title)}</h2>
              <p>${safeText(item.category)} · ${safeText(item.type)}</p>
              <p>${safeText(item.description || 'Sem descrição.')}</p>
              <div class="actions">
                <button class="btn" id="playBtn">Reproduzir</button>
                <button class="btn secondary" id="favBtn">${fav ? 'Remover favorito' : 'Favoritar'}</button>
                ${item.downloadUrl ? '<button class="btn secondary" id="dlBtn">Download</button>' : ''}
              </div>
              <div id="playerSlot"></div>
            </div>
          </div>
        </section>
      </div>`;

    $('#closeM', root).onclick = () => root.innerHTML = '';
    $('#playBtn', root).onclick = () => onPlay(item, $('#playerSlot', root));
    $('#favBtn', root).onclick = () => onFav(item);
    if ($('#dlBtn', root)) $('#dlBtn', root).onclick = () => onDownload(item);
  },

  mountPlayer(item, holder, onProgress) {
    holder.innerHTML = `<div class="player-wrap"><video id="player" controls></video><div class="actions" style="margin-top:.5rem"><button id="pip" class="btn secondary">PiP</button><button id="retry" class="btn secondary">Retry</button></div></div>`;
    const video = holder.querySelector('#player');
    const p = attachPlayer(video, item.streamUrl, (e) => this.toast(e));
    holder.querySelector('#retry').onclick = () => p.retry();
    holder.querySelector('#pip').onclick = () => p.pip().catch(() => this.toast('PiP não suportado.'));
    video.addEventListener('timeupdate', () => {
      const progress = video.duration ? video.currentTime / video.duration : 0;
      onProgress(progress);
    });
  },
};
