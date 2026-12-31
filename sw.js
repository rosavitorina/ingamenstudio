// Ingamen Studio offline: na primeira visita guarda os arquivos do Studio; depois, com rede busca sempre a versão nova
// (e atualiza a cópia) e sem rede responde com a cópia guardada.
// A lista é escrita à mão (o projeto não tem build); test/offline.test.js falha se ela não bater com o repo.
// Pastas em vez de index.html: o servidor redireciona ".../index.html" para a pasta, e resposta redirecionada não serve para abrir página.
const CACHE = 'ingamen-v3';
const ARQUIVOS = [
  "./",
  "manifest.webmanifest",
  "docs/prints/capturar.jpg",
  "docs/prints/comparar.jpg",
  "docs/prints/editar.jpg",
  "docs/prints/estudio.png",
  "docs/prints/exportar.jpg",
  "docs/prints/github.jpg",
  "docs/prints/importar.png",
  "docs/prints/imprimir.jpg",
  "docs/prints/link.jpg",
  "docs/prints/textos.jpg",
  "docs/prints/textos.png",
  "editor-telas/",
  "editor-telas/captura.js",
  "editor-telas/estilo.css",
  "editor-telas/js/acessibilidade.js",
  "editor-telas/js/acoes.js",
  "editor-telas/js/botoes.js",
  "editor-telas/js/camadas.js",
  "editor-telas/js/canvas.js",
  "editor-telas/js/celular.js",
  "editor-telas/js/dados.js",
  "editor-telas/js/efeitos.js",
  "editor-telas/js/estado.js",
  "editor-telas/js/estilos.js",
  "editor-telas/js/exportacao.js",
  "editor-telas/js/formas.js",
  "editor-telas/js/github.js",
  "editor-telas/js/interativo.js",
  "editor-telas/js/link.js",
  "editor-telas/js/gradientes.js",
  "editor-telas/js/icones.js",
  "editor-telas/js/imagens.js",
  "editor-telas/js/inicio.js",
  "editor-telas/js/inspetor.js",
  "editor-telas/js/mesclar.js",
  "editor-telas/js/objetos.js",
  "editor-telas/js/paleta.js",
  "editor-telas/js/png.js",
  "editor-telas/js/previa.js",
  "editor-telas/js/projeto.js",
  "editor-telas/js/recorte.js",
  "editor-telas/js/render-comum.js",
  "editor-telas/js/render-editor.js",
  "editor-telas/js/tema-cedo.js",
  "editor-telas/js/tema.js",
  "editor-telas/js/templates.js",
  "editor-telas/js/texto-rico.js",
  "editor-telas/js/textos-ponte.js",
  "editor-telas/js/trancas.js",
  "editor-telas/js/transformar.js",
  "editor-telas/js/util.js",
  "editor-telas/js/vinculos.js",
  "marca/costura.png",
  "marca/fontes/courier-prime-bold.woff2",
  "marca/fontes/dela-400.woff2","marca/fontes/kaisei-700.woff2",
  "marca/fontes/mincho-500.woff2",
  "marca/fontes/mincho-800.woff2",
  "marca/icone-192.png",
  "marca/icone-512.png",
  "marca/icone-maskable-512.png",
  "marca/montanha.svg",
  "marca/tema.css",
  "texto/",
  "texto/app.js",
  "texto/dinamicos.js",
  "texto/extrair.js",
  "texto/projeto.js"
];

self.addEventListener('install', e => {
  // cache: 'reload' busca direto do servidor, sem passar pela memória comum do navegador
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ARQUIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(nomes => Promise.all(nomes.filter(n => n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const pedido = e.request, url = new URL(pedido.url);
  if (pedido.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;   // outros sites, envios e o servidor passam direto
  e.respondWith(fetch(pedido).then(resposta => {
    if (resposta.ok && resposta.type === 'basic' && !resposta.redirected) {
      const copia = resposta.clone();
      e.waitUntil(caches.open(CACHE).then(c => c.put(pedido, copia)).catch(() => {}));   // sem espaço ou resposta parcial: segue sem guardar
    }
    return resposta;
  }, async () => {
    const c = await caches.open(CACHE);
    const pasta = url.pathname.endsWith('/index.html') ? url.origin + url.pathname.slice(0, -'index.html'.length) : null;
    // primeiro o endereço exato; só depois ignora o "?algo", senão uma visita antiga com "?algo" ganharia da cópia mais nova
    return (await c.match(pedido)) || (await c.match(url.origin + url.pathname)) || (await c.match(pedido, { ignoreSearch: true })) || (pasta && await c.match(pasta)) || Response.error();
  }));
});
