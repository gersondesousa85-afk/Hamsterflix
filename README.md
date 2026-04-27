# Hamsterflix IPTV (Refatorado)

Player IPTV web em HTML/CSS/JS, com consumo de API remota de listas e adaptação automática para o formato interno do app.

## O que foi implementado

- API remota principal: `https://snippet.host/aifzzq/raw`
- Adaptação de múltiplos formatos de lista (string URL, objetos com `url/m3u/lista`, e credenciais tipo Xtream).
- Seleção automática do melhor servidor (latência/disponibilidade/tempo de resposta).
- Troca manual de servidor e persistência do último servidor.
- Parsing real de playlist M3U (`#EXTINF`) para canais/categorias/logo/url.
- Player compatível com HLS.js.
- Histórico, continuar assistindo, favoritos, cache local, busca e navegação moderna.

## Estrutura

- `index.html`
- `styles.css`
- `js/api.js`
- `js/player.js`
- `js/storage.js`
- `js/ui.js`
- `js/router.js`
- `js/promotions.js`
- `js/utils.js`
- `js/state.js`
- `js/main.js`

## Executar

Abra `index.html` em um navegador moderno (com internet para CDN do HLS.js e acesso à API de listas).
