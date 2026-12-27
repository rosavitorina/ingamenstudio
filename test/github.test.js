import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio } from './helpers/estudio.js';
import { simularGithub as simularGithubBase } from './helpers/github.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

const REPO = {
  'index.html': `<!doctype html><title>Início</title><link rel="stylesheet" href="css/estilo.css"><body>
    <h1>Olá do repositório</h1><img src="img/logo.png" width="60" height="60" alt="logo"><a href="sobre.html">Sobre</a>
    <script>window.parent.__executou = 1; document.title = 'mudou'</script><img src="x.png" onerror="parent.__executou = 2"></body>`,
  'sobre.html': '<!doctype html><title>Sobre</title><body><h2>Sobre nós</h2><p>Texto da página sobre.</p></body>',
  'css/estilo.css': 'body{margin:0;background:#112233;color:#fff;font-family:Inter,sans-serif} h1{font-size:48px;padding:20px}',
  'img/logo.png': PNG,
  'app/public/index.html': '<!doctype html><body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>',
  'node_modules/lib/index.html': '<body><h1>não deve aparecer</h1></body>',
};

// Repositório falso dono/site; o simulador fica em test/helpers/github.js (outros testes sobem outros repositórios)
const simularGithub = (page, opcoes = {}) => simularGithubBase(page, { repo: REPO, ...opcoes });
const caso = (nome, fn) => test(nome, async () => {
  const ctx = await abrirEstudio();
  try { await fn(ctx); assert.deepEqual(ctx.erros, []); } finally { await ctx.browser.close(); }
});
const abrirGithub = async page => { await page.click('#top [data-act=open]'); await page.click('#mbox [data-act=github]'); };
const abrirModal = async (page, repo, token = '') => {
  await abrirGithub(page);
  await page.fill('#ghRepo', repo); if (token) { await page.click('#ghMais summary'); await page.fill('#ghTok', token); }
  await page.click('[data-act=ghlist]');
};

test('ghParse entende os formatos de endereço', async () => {
  const { browser, page } = await abrirEstudio();
  try {
    const r = await page.evaluate(() => ['dono/site', 'https://github.com/dono/site', 'https://github.com/dono/site.git', 'git@github.com:dono/site.git',
      'https://github.com/dono/site/tree/dev/paginas/x', 'lixo', ''].map(ghParse));
    assert.deepEqual(r[0], { o: 'dono', r: 'site', ref: '', dir: '' });
    assert.deepEqual(r[1], r[0]); assert.deepEqual(r[2], r[0]); assert.deepEqual(r[3], r[0]);
    assert.deepEqual(r[4], { o: 'dono', r: 'site', ref: 'dev', dir: 'paginas/x' });
    assert.equal(r[5], null); assert.equal(r[6], null);
    const pr = await page.evaluate(() => ['https://github.com/dono/site/pull/7', 'https://github.com/dono/site/pull/7/files', 'github.com/dono/site/pull/7#issuecomment-1'].map(ghParse));
    for (const p of pr) assert.deepEqual(p, { o: 'dono', r: 'site', ref: '', dir: '', pr: 7 });
  } finally { await browser.close(); }
});

caso('repositório público: lista as páginas e importa cada uma como tela, sem rodar scripts', async ({ page }) => {
  const chamadas = await simularGithub(page);
  await abrirModal(page, 'https://github.com/dono/site');
  await page.waitForSelector('.ghrow');
  const lista = await page.$$eval('.ghrow input', is => is.map(i => i.dataset.p));
  assert.deepEqual(lista, ['index.html', 'sobre.html', 'app/public/index.html']);   // raiz primeiro, node_modules fora
  const antes = await page.evaluate(() => project.screens.length);
  await page.click('[data-act=ghimport]');
  await page.waitForSelector('#ghStatus b', { timeout: 20000 });   // houve aviso: a página de app não tem conteúdo
  const status = await page.textContent('#ghStatus');
  assert.match(status, /2 tela\(s\) importada\(s\)/);
  assert.match(status, /app\/public\/index\.html: sem conteúdo/);
  const telas = await page.evaluate(() => project.screens.slice(-2).map(s => ({ nome: s.name, els: s.els.map(e => [e.kind, e.p.text, (e.p.src || '').slice(0, 14), e.p.size]), fill: s.fill.c1 })));
  assert.equal(await page.evaluate(() => project.screens.length), antes + 2);
  assert.equal(telas[0].nome, 'site · index.html'); assert.equal(telas[1].nome, 'site · sobre.html');
  assert.ok(telas[0].els.some(e => e[0] === 'text' && e[1] === 'Olá do repositório' && e[3] === 48), 'texto e CSS do repositório aplicados');
  assert.ok(telas[0].els.some(e => e[0] === 'image' && e[2] === 'data:image/png'), 'imagem do repositório embutida');
  assert.equal(telas[0].fill, '#112233');
  assert.ok(telas[1].els.some(e => e[1] === 'Texto da página sobre.'));
  assert.equal(await page.evaluate(() => window.__executou), undefined, 'o JavaScript da página não pode rodar');
  assert.deepEqual(await page.evaluate(() => project.screens.slice(-2).map(s => s.original?.els.length === s.els.length)), [true, true], 'cada tela importada guarda o original');
  assert.ok(chamadas.every(c => !c.auth), 'sem token, nada de Authorization');
});

caso('repositório privado: sem token explica o que fazer; com token usa a API autenticada', async ({ page }) => {
  const chamadas = await simularGithub(page, { privado: true });
  await abrirModal(page, 'dono/site');
  await page.waitForFunction(() => /privado, informe um token/.test(document.querySelector('#ghStatus').textContent));
  assert.equal(await page.locator('.ghrow').count(), 0);
  assert.ok(await page.isVisible('#ghTok'), 'mostra onde colar o token');

  await page.fill('#ghTok', 'segredo');
  await page.click('[data-act=ghlist]');
  await page.waitForSelector('.ghrow');
  await page.click('[data-act=ghimport]');
  await page.waitForFunction(() => /2 tela|importada/.test(document.querySelector('#ghStatus')?.textContent || ''), null, { timeout: 20000 });
  assert.equal(await page.evaluate(() => project.screens.filter(s => s.name.startsWith('site ·')).length), 2);
  const comToken = chamadas.filter(c => c.auth);
  assert.ok(comToken.length > 3 && comToken.every(c => c.auth === 'Bearer segredo' && c.host === 'api.github.com'), 'token só vai para a API do GitHub');
  assert.ok(chamadas.some(c => c.path.includes('/contents/index.html')));
  assert.equal(await page.evaluate(() => localStorage.getItem('importella:gh-token')), null, 'só lembra o token se pedirem');
  assert.ok(!(await page.evaluate(() => JSON.stringify(project) + exportHTML(cur))).includes('segredo'), 'token fora do projeto e do HTML exportado');
});

caso('token inválido, repositório inexistente e branch errada têm mensagens claras', async ({ page }) => {
  await page.route(/api\.github\.com/, route => {
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const u = new URL(route.request().url()), auth = route.request().headers().authorization;
    const r = (status, msg) => route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify({ message: msg }) });
    if (auth === 'Bearer velho') return r(401, 'Bad credentials');
    if (u.pathname === '/repos/dono/x') return route.fulfill({ status: 403, headers: { ...CORS, 'access-control-expose-headers': 'x-ratelimit-remaining', 'x-ratelimit-remaining': '0' }, contentType: 'application/json', body: '{"message":"rate limit"}' });
    if (u.pathname === '/repos/dono/site') return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '{"default_branch":"main"}' });
    return r(404, 'Not Found');
  });
  const msg = () => page.evaluate(() => document.querySelector('#ghStatus').textContent);
  await abrirModal(page, 'dono/site', 'velho');
  await page.waitForFunction(() => /recusou o token/.test(document.querySelector('#ghStatus').textContent));
  await page.fill('#ghTok', ''); await page.fill('#ghRepo', 'dono/nada'); await page.click('[data-act=ghlist]');
  await page.waitForFunction(() => /não encontrado/.test(document.querySelector('#ghStatus').textContent));
  await page.fill('#ghRepo', 'dono/x'); await page.click('[data-act=ghlist]');
  await page.waitForFunction(() => /Limite de consultas/.test(document.querySelector('#ghStatus').textContent));
  await page.fill('#ghRepo', 'dono/site'); await page.fill('#ghRef', 'inexistente'); await page.click('[data-act=ghlist]');
  await page.waitForFunction(() => /Branch "inexistente" não encontrada/.test(document.querySelector('#ghStatus').textContent));
  await page.fill('#ghRepo', 'lixo'); await page.click('[data-act=ghlist]');
  assert.match(await msg(), /dono\/repositorio/);
});

caso('Importar pergunta computador ou GitHub, a aba Telas não repete o GitHub, e o token só é lembrado quando marcado', async ({ page }) => {
  await simularGithub(page, { privado: true });
  assert.equal(await page.locator('#top [data-act=github], #top [data-act=savejson]').count(), 0, 'GitHub e Salvar saíram do cabeçalho');
  await page.click('#tabs [data-tab=screens]');
  assert.equal(await page.locator('#pane-screens [data-sa=gh]').count(), 0, 'a aba Telas não tem mais o atalho do GitHub');
  await page.click('#top [data-act=open]');
  assert.deepEqual(await page.$$eval('#mbox .escolha b', b => b.map(x => x.textContent)), ['Do computador', 'Do GitHub', 'Por link', 'Navegar e capturar']);
  await page.click('#mbox [data-act=github]');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'ghRepo', 'o foco vai para o campo ao trocar de janela');
  await page.click('#ghMais summary');
  await page.fill('#ghRepo', 'dono/site'); await page.fill('#ghTok', 'segredo'); await page.check('#ghLembrar');
  await page.click('[data-act=ghlist]');
  await page.waitForSelector('.ghrow');
  assert.equal(await page.evaluate(() => localStorage.getItem('importella:gh-token')), 'segredo');
  await page.click('[data-act=close]'); await abrirGithub(page);
  assert.equal(await page.inputValue('#ghTok'), 'segredo');
});

const SITE_DOCS = {
  'docs/index.html': '<!doctype html><link rel="stylesheet" href="/site/css/a.css"><body><h1>Home</h1><img src="/site/img/logo.png" width="50" height="50"></body>',
  'docs/sobre.html': '<!doctype html><link rel="stylesheet" href="/css/a.css"><body><h2>Sobre</h2><div class="foto"></div><img src="/img/logo.png" width="50" height="50"></body>',
  'docs/css/a.css': 'body{margin:0;background:#334455;color:#fff} h2{font-size:40px} .foto{width:80px;height:80px;background:url(/img/logo.png)}',
  'docs/img/logo.png': PNG,
};

caso('site publicado de uma subpasta (caminhos absolutos) e falha passageira: todas as telas vêm com estilo e imagem', async ({ page }) => {
  await simularGithub(page, { repo: SITE_DOCS, falhaUma: 'docs/css/a.css' });
  await abrirModal(page, 'dono/site');
  await page.waitForSelector('.ghrow');
  await page.click('[data-act=ghimport]');
  await page.waitForFunction(() => project.screens.filter(s => s.name.startsWith('site ·')).length === 2, null, { timeout: 30000 });
  assert.equal(await page.locator('#ghStatus b').count(), 0, 'sem avisos: tudo carregou');
  const telas = await page.evaluate(() => project.screens.slice(-2).map(s => ({ fill: s.fill.c1, els: s.els.map(e => [e.kind, e.p.size, (e.p.src || '').slice(0, 14)]) })));
  for (const t of telas) { assert.equal(t.fill, '#334455'); assert.ok(t.els.some(e => e[0] === 'image' && e[2] === 'data:image/png'), 'imagem embutida'); }
  assert.ok(telas[1].els.some(e => e[1] === 40), 'CSS aplicado na segunda página');
});

caso('recurso que não existe no repositório é avisado em vez de falhar em silêncio', async ({ page }) => {
  await simularGithub(page, { repo: { 'index.html': '<!doctype html><link rel="stylesheet" href="css/some.css"><body><h1>Oi</h1><img src="img/x.png" width="40" height="40"></body>' } });
  await abrirModal(page, 'dono/site');
  await page.waitForSelector('.ghrow');
  await page.click('[data-act=ghimport]');
  await page.waitForSelector('#ghStatus b', { timeout: 20000 });
  assert.match(await page.textContent('#ghStatus'), /index\.html: 2 recurso\(s\) não carregaram/);
});

caso('imagem dentro de SVG vem embutida; imagem que só o JavaScript coloca é avisada', async ({ page }) => {
  await simularGithub(page, { repo: {
    'index.html': `<!doctype html><body><h1>Céu</h1><svg width="200" height="100"><image href="assets/sky/rock.png" width="200" height="100"/></svg>
      <img id="foto" src="img/a.png" width="40" height="40"><script src="js/galeria.js"></script>
      <script>const capa = 'img/capa.webp'; document.body.style.background = "url(img/a.png)"</script></body>`,
    'assets/sky/rock.png': PNG, 'img/a.png': PNG, 'img/b.png': PNG, 'img/capa.webp': PNG,
    'js/galeria.js': "const fotos = ['img/a.png', '/img/b.png', 'img/nao-existe.png']; setInterval(() => foto.src = fotos[i++ % 3], 3000);",
  } });
  await abrirModal(page, 'dono/site');
  await page.waitForSelector('.ghrow');
  await page.click('[data-act=ghimport]');
  await page.waitForSelector('#ghStatus b', { timeout: 20000 });
  const status = await page.textContent('#ghStatus');
  assert.match(status, /index\.html: 2 imagem\(ns\) só aparecem pelo JavaScript/);
  assert.match(status, /img\/b\.png/); assert.match(status, /img\/capa\.webp/);
  assert.doesNotMatch(status, /nao-existe|img\/a\.png|rock/, 'a que já está na página não entra; a que não existe no repositório também não');
  const svg = await page.evaluate(() => scr().els.find(e => e.kind === 'svg' && e.p.svg.includes('<image')).p.svg);
  assert.match(svg, /href="data:image\/png;base64,/);
  assert.deepEqual(await page.evaluate(() => imagensFaltando()), []);
  // as imagens só do JavaScript ficam na aba Componentes para arrastar
  assert.match(status, /Componentes → Imagens do repositório/);
  assert.deepEqual(await page.evaluate(() => project.imagensRepo.map(m => [m.nome, m.src.slice(0, 11), m.w])), [['img/b.png', 'data:image/', 1], ['img/capa.webp', 'data:image/', 1]]);
  await page.click('#mbox [data-act=close]');
  await page.click('#tabs [data-tab=comp]');
  assert.equal(await page.locator('#imgsRepo .tile').count(), 2);
  const antes = await page.evaluate(() => scr().els.length);
  await page.click('#imgsRepo [data-key="repoimg:1"]');
  const novo = await page.evaluate(() => { const e = scr().els.at(-1); return [e.kind, e.name, e.p.src.slice(0, 15), e.p.fill.type]; });
  assert.equal(await page.evaluate(() => scr().els.length), antes + 1);
  assert.deepEqual(novo, ['image', 'capa.webp', 'data:image/webp', 'none']);
  // vai junto no .json do projeto e some da lista pelo ✕
  const salvo = await page.evaluate(() => normalizarProjeto(JSON.parse(JSON.stringify(project))).imagensRepo.length);
  assert.equal(salvo, 2);
  page.once('dialog', d => d.accept());
  await page.hover('#imgsRepo [data-key="repoimg:0"]'); await page.click('#imgsRepo [data-repoimgdel="0"]');
  assert.deepEqual(await page.evaluate(() => project.imagensRepo.map(m => m.nome)), ['img/capa.webp']);
});

// ===== link de branch com barra no nome e link de pull request =====

caso('link de branch com barra no nome (feat/nova) acha a branch certa, com ou sem pasta', async ({ page }) => {
  const chamadas = await simularGithub(page);
  await abrirModal(page, 'https://github.com/dono/site/tree/feat/nova');
  await page.waitForSelector('.ghrow');
  assert.match(await page.textContent('#ghStatus'), /\(feat\/nova\)/);
  assert.deepEqual(await page.$$eval('.ghrow input', is => is.map(i => i.dataset.p)), ['index.html', 'sobre.html', 'app/public/index.html']);
  assert.ok(!chamadas.some(c => c.path.endsWith('/git/trees/feat')), 'tentou a branch "feat", que não existe');
  await page.click('#mbox [data-act=close]');
  await abrirModal(page, 'https://github.com/dono/site/tree/feat/nova/app/public');
  await page.waitForFunction(() => document.querySelectorAll('.ghrow').length === 1);
  assert.deepEqual(await page.$$eval('.ghrow input', is => is.map(i => i.dataset.p)), ['app/public/index.html']);
  assert.match(await page.textContent('#ghStatus'), /\(feat\/nova\)/);
});

caso('link de branch com barra: os arquivos são buscados na branch inteira', async ({ page }) => {
  const chamadas = await simularGithub(page);
  await abrirModal(page, 'https://github.com/dono/site/tree/feat/nova');
  await page.waitForSelector('.ghrow');
  await page.click('[data-act=ghimport]');
  await page.waitForFunction(() => project.screens.some(s => /Início|index/i.test(s.name)), null, { timeout: 20000 });
  assert.ok(chamadas.some(c => c.host === 'raw.githubusercontent.com' && c.path === '/dono/site/feat/nova/index.html'), 'não buscou em feat/nova');
});

caso('link sem barra extra continua como antes: branch simples e pasta', async ({ page }) => {
  const chamadas = await simularGithub(page);
  await abrirModal(page, 'https://github.com/dono/site/tree/main/app/public');
  await page.waitForFunction(() => document.querySelectorAll('.ghrow').length === 1);
  assert.deepEqual(await page.$$eval('.ghrow input', is => is.map(i => i.dataset.p)), ['app/public/index.html']);
  assert.ok(chamadas.some(c => c.path === '/repos/dono/site/git/trees/main'));
});

caso('link de pull request importa o conteúdo do PR, mesmo com a branch já apagada', async ({ page }) => {
  const chamadas = await simularGithub(page);
  await abrirModal(page, 'https://github.com/dono/site/pull/7');
  await page.waitForSelector('.ghrow');
  assert.match(await page.textContent('#ghStatus'), /PR #7/); assert.match(await page.textContent('#ghStatus'), /feat\/nova/);
  assert.ok(chamadas.some(c => c.path === '/repos/dono/site/git/trees/abc123'), 'não leu a árvore pelo commit do PR');
  await page.click('[data-act=ghimport]');
  await page.waitForFunction(() => project.screens.some(s => /Início|index/i.test(s.name)), null, { timeout: 20000 });
  assert.ok(chamadas.some(c => c.host === 'raw.githubusercontent.com' && c.path === '/dono/site/abc123/index.html'), 'não buscou os arquivos pelo commit do PR');
});

caso('link de pull request que não existe avisa com o número', async ({ page }) => {
  await simularGithub(page);
  await abrirModal(page, 'https://github.com/dono/site/pull/99');
  await page.waitForFunction(() => /Pull request #99 não encontrado/.test(document.querySelector('#ghStatus').textContent));
  assert.equal(await page.$('.ghrow'), null);
});

caso('o campo Branch preenchido vale mais que o link de pull request', async ({ page }) => {
  const chamadas = await simularGithub(page);
  await abrirGithub(page);
  await page.fill('#ghRepo', 'https://github.com/dono/site/pull/7'); await page.click('#ghMais summary'); await page.fill('#ghRef', 'main');
  await page.click('[data-act=ghlist]'); await page.waitForSelector('.ghrow');
  assert.match(await page.textContent('#ghStatus'), /\(main\)/);
  assert.ok(!chamadas.some(c => c.path.includes('/pulls/')), 'consultou o PR sem precisar');
});

caso('Importar → Por link abre a janela do importar por link', async ({ page }) => {
  await page.click('#top [data-act=open]');
  await page.click('#mbox .escolha[data-act=capture]');
  await page.waitForSelector('#linkUrl');
});

caso('página montada por JavaScript: a importação avisa que o resultado vem diferente e aponta o caminho', async ({ page }) => {
  const repo = {
    'index.html': '<!doctype html><title>App</title><script src="https://cdn.tailwindcss.com"></script><body class="flex"><aside><h1 class="text-xl">Menu</h1></aside><main id="canvas"></main><script src="telas.js"></script></body>',
    'telas.js': 'document.getElementById("canvas").innerHTML = "<h2>Tela</h2>";' + ' // enchimento'.repeat(4000),
    'simples.html': '<!doctype html><title>Simples</title><body><h1>Só HTML</h1><script>console.log(1)</script></body>',
  };
  await simularGithub(page, { repo });
  await abrirModal(page, 'dono/site');
  await page.waitForSelector('.ghrow');
  await page.click('[data-act=ghimport]');
  await page.waitForSelector('#ghStatus b', { timeout: 20000 });
  const status = await page.textContent('#ghStatus');
  assert.match(status, /index\.html: .*Tailwind.*sem (o )?estilo/, 'avisa que o visual vem de um script');
  assert.match(status, /index\.html: esta página tem muito JavaScript \(\d+ KB\)/, 'avisa que a tela é montada por JavaScript');
  assert.match(status, /Navegar e capturar[\s\S]*Por link[\s\S]*linha de comando/, 'diz o que usar no lugar');
  assert.doesNotMatch(status, /simples\.html/, 'página com um script pequeno não ganha aviso');
  assert.match(status, /Importar → Por link/, 'aponta o caminho pelo menu Importar, como os outros avisos');
  assert.doesNotMatch(status, /botão Capturar|Capturar → Por link/, 'um caminho só no texto (o botão Capturar do topo abre o mesmo diálogo)');
  assert.equal(await page.$$eval('#ghStatus ul.avisos li', l => l.length), 2, 'um item por aviso');
});

caso('shadow DOM declarativo da página não roda script nem busca CSS de fora na importação', async ({ page }) => {
  const repo = { 'index.html': `<!doctype html><body><h1>Oi</h1><div><template shadowrootmode="open"><p>sombra</p>
    <script src="js/tema-cedo.js"></script><link rel="stylesheet" href="https://mal.exemplo/x.css"></template></div></body>` };
  await simularGithub(page, { repo });
  await abrirModal(page, 'dono/site');
  await page.waitForSelector('.ghrow');
  const pedidos = []; page.on('request', r => pedidos.push(r.url()));
  await page.click('[data-act=ghimport]');
  await page.waitForFunction(() => project.screens.some(s => /index\.html/.test(s.name)), null, { timeout: 20000 });
  assert.deepEqual(pedidos.filter(u => /tema-cedo\.js|mal\.exemplo/.test(u)), []);
});

caso('o diálogo do GitHub aponta o Por link pelo menu Importar, um caminho só', async ({ page }) => {
  await simularGithub(page); await abrirModal(page, 'dono/site'); await page.waitForSelector('.ghrow');
  const texto = await page.textContent('#mbox');
  assert.doesNotMatch(texto, /botão Capturar/);
  assert.match(texto, /Importar → Por link/);
});

/* ---------- Links entre telas (#24) ---------- */
const importarMarcadas = async (page, caminhos) => {
  await page.waitForSelector('.ghrow');
  await page.$$eval('.ghrow input', (is, cs) => is.forEach(i => { i.checked = cs.includes(i.dataset.p); }), caminhos);
  await page.click('[data-act=ghimport]');
  await page.waitForFunction(() => !GH.busy && /importada/.test((document.querySelector('#ghStatus')?.textContent || '') + document.querySelector('#toast').textContent), null, { timeout: 30000 });
};
const linkSobre = page => page.evaluate(() => { const t = project.screens.find(s => s.name === 'site · index.html'); const e = t.els.find(x => x.p.href === 'sobre.html'); return e && { link: e.p.link, sem: e.p.linkSem, id: e.id }; });

caso('importar index.html e sobre.html liga o link "Sobre" à tela de sobre.html, e a prévia navega', async ({ page }) => {
  await simularGithub(page);
  await abrirModal(page, 'dono/site'); await importarMarcadas(page, ['index.html', 'sobre.html']);
  const r = await linkSobre(page), sobre = await page.evaluate(() => project.screens.find(s => s.name === 'site · sobre.html').id);
  assert.equal(r.link, sobre); assert.equal(r.sem, undefined);
  assert.match(await page.textContent('#ghStatus'), /1 elemento\(s\) ligado\(s\) a outra tela/);
  await page.evaluate(() => { document.querySelector('#modal').classList.remove('on'); go(project.screens.find(s => s.name === 'site · index.html').id); });
  const pronta = page.evaluate(() => new Promise(ok => addEventListener('message', e => e.data?.tipo === 'previa-tela' && ok())));   // o script da vista já rodou
  await page.click('#top [data-act=preview]'); await pronta;
  await page.frameLocator('#pvAtual iframe').locator('.screen:not([hidden]) [data-go]').first().evaluate(n => n.click());
  await page.waitForFunction(id => PREVIA.telaId === id, sobre);
});

caso('importar só index.html: o link fica sem vínculo, com o motivo no Inspetor; tela de link com o mesmo endereço não liga', async ({ page }) => {
  await simularGithub(page);
  await abrirModal(page, 'dono/site'); await importarMarcadas(page, ['index.html']);
  const r = await linkSobre(page);
  assert.deepEqual([r.link, r.sem], ['', 'nenhuma']);
  await page.evaluate(id => { document.querySelector('#modal').classList.remove('on'); go(project.screens.find(s => s.name === 'site · index.html').id); sel = [id]; render(); }, r.id);
  assert.match(await page.textContent('#right'), /Link original: sobre\.html \(nenhuma tela importada corresponde\)/);
  // uma página importada por link com o mesmo endereço do blob não é a tela do repositório: não liga, e o motivo fica
  await page.evaluate(() => importCapture({ editorTelasCaptura: 1, url: 'https://github.com/dono/site/blob/main/sobre.html', screen: { name: 'x', w: 400, h: 300, fill: {}, els: [{ kind: 'box', x: 0, y: 0, w: 10, h: 10, p: {} }] } }));
  assert.deepEqual(Object.values(await linkSobre(page)).slice(0, 2), ['', 'nenhuma']);
});

caso('dois repositórios com sobre.html: o link liga com o do mesmo repositório', async ({ page }) => {
  await simularGithubBase(page, { repo: { 'sobre.html': '<!doctype html><body><h2>Sobre do B</h2></body>' }, nome: 'b' });
  await simularGithub(page, { passaAdiante: true });
  await abrirModal(page, 'dono/b'); await importarMarcadas(page, ['sobre.html']);
  await page.evaluate(() => document.querySelector('#modal').classList.remove('on'));
  await abrirModal(page, 'dono/site'); await importarMarcadas(page, ['index.html', 'sobre.html']);
  const r = await linkSobre(page), ids = await page.evaluate(() => ({ site: project.screens.find(s => s.name === 'site · sobre.html').id, b: project.screens.find(s => s.name === 'b · sobre.html').id }));
  assert.equal(r.link, ids.site); assert.notEqual(r.link, ids.b);
});

caso('vínculo apagado à mão não volta na importação seguinte', async ({ page }) => {
  await simularGithub(page);
  await abrirModal(page, 'dono/site'); await importarMarcadas(page, ['index.html', 'sobre.html']);   // liga sozinho
  assert.notEqual((await linkSobre(page)).link, '');
  const r = await linkSobre(page);
  await page.evaluate(id => { document.querySelector('#modal').classList.remove('on'); go(project.screens.find(s => s.name === 'site · index.html').id); sel = [id]; render(); }, r.id);
  await page.selectOption('#right select[data-k="p.link"]', '');   // a pessoa troca para "— nenhuma —"
  assert.equal(await page.evaluate(id => byId(id).p.linkManual, r.id), true);
  await page.evaluate(() => document.querySelector('#modal').classList.remove('on'));
  await page.evaluate(() => { const s = project.screens.find(x => x.name === 'site · sobre.html'); project.screens.splice(project.screens.indexOf(s), 1); commit(); });
  await abrirModal(page, 'dono/site'); await importarMarcadas(page, ['sobre.html']);   // o destino volta a existir, único
  assert.equal((await linkSobre(page)).link, '', 'a escolha à mão vale mais que a importação');
});
