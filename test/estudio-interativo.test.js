// Tarefa 4.1: medir o isolamento antes de construir a prévia interativa (porta de decisão do PR 5).
// O projeto roda na caixa (caixa/, outro site) num iframe interno com sandbox. Aqui o "Studio" é a página de teste
// test/fixtures/interativo/pai.html, servida em 127.0.0.1; a caixa é servida em localhost, que para o navegador é
// outro site. O Chromium é lançado com --site-per-process porque o headless-shell do Playwright não separa processos
// por site sozinho, ao contrário do Chrome de computador (o celular separa só em parte: docs/LIMITES.md).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { subirServidor } from './helpers/servidor.js';
import { readFileSync } from 'node:fs';
import { abrirEstudio, nadaForaDaCaixa } from './helpers/estudio.js';
import { simularGithub } from './helpers/github.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let srv, fora, pedidosFora = [];

// "Internet de fora": um servidor à parte que só anota o que chegou.
function subirFora() {
  const s = http.createServer((req, res) => { pedidosFora.push(new URL(req.url, 'http://x').search.slice(1)); res.writeHead(200, { 'Access-Control-Allow-Origin': '*' }); res.end('ok'); });
  return new Promise(ok => s.listen(0, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${s.address().port}/`, fechar: () => new Promise(f => { s.close(f); s.closeAllConnections(); }) })));
}

before(async () => { srv = await subirServidor(raiz); fora = await subirFora(); });
after(async () => { await srv.fechar(); await fora.fechar(); });

const porta = () => new URL(srv.url).port;
const urlPai = (pagina, extra = '') => `${srv.url}/test/fixtures/interativo/pai.html?caixa=${encodeURIComponent(`http://localhost:${porta()}/caixa/` + extra)}` +
  `&pagina=${encodeURIComponent('/test/fixtures/interativo/' + pagina)}&fora=${encodeURIComponent(fora.url)}`;

async function comNavegador(fn) {
  const browser = await chromium.launch({ args: ['--site-per-process'] });
  try { await fn(browser); } finally { await browser.close(); }
}
const esperarMensagem = (page, tipo, timeout = 10000) => page.waitForFunction(t => window.recebidas.some(m => m && m.tipo === t), tipo, { timeout });

test('studio_responde_com_caixa_travada: um laço infinito trava só o projeto, nem a caixa nem o Studio (5 de 5)', () => comNavegador(async browser => {
  for (let i = 0; i < 5; i++) {
    const page = await browser.newPage();
    await page.goto(urlPai('trava.html'));
    await page.waitForTimeout(3000);   // a página entra no laço 1,5 s depois de carregar
    // Guarda: o projeto (iframe interno) tem de estar mesmo travado, senão o teste não mede nada.
    const responde = f => Promise.race([f.evaluate(() => 'responde').catch(e => 'erro: ' + e.message), new Promise(ok => setTimeout(() => ok('travado'), 1000))]);
    const projeto = page.frames().find(f => f.url() === 'about:srcdoc');
    const caixa = page.frames().find(f => f.url().startsWith(`http://localhost:${porta()}/caixa/`));
    assert.equal(await responde(projeto), 'travado', `rodada ${i + 1}: o projeto não entrou no laço`);
    // Medido em 24/12/2026: com processos por site, o iframe com sandbox ganha processo próprio, e a caixa continua viva
    // (pode vigiar o projeto e avisar o Studio, Tarefa 4.3).
    assert.equal(await responde(caixa), 'responde', `rodada ${i + 1}: a caixa travou junto`);
    const t0 = Date.now();
    assert.equal(await page.evaluate(() => 1 + 1), 2);
    assert.ok(Date.now() - t0 < 1000, `rodada ${i + 1}: o Studio demorou ${Date.now() - t0} ms para responder`);
    await page.close();
  }
}));

test('caixa_nao_alcanca_o_estudio: o projeto não vê o Studio; se navegar para fora, o Studio fica sabendo', () => comNavegador(async browser => {
  pedidosFora = [];
  const page = await browser.newPage();
  await page.goto(urlPai('fuga.html'));
  await esperarMensagem(page, 'bloqueado');
  const r = await page.evaluate(() => JSON.parse(window.recebidas.find(m => m.tipo === 'bloqueado').href));
  // Nada do Studio nem da caixa: documento, armazenamento e cookie dão erro, e o topo não pode ser trocado.
  assert.match(r['parent.document'], /^erro:SecurityError/);
  assert.match(r['top.document'], /^erro:SecurityError/);
  assert.match(r.localStorage, /^erro:SecurityError/);
  assert.match(r['top.localStorage'], /^erro:SecurityError/);
  assert.match(r.cookie, /^erro:SecurityError/);
  assert.match(r['top.location'], /^erro:SecurityError/);
  assert.match(r['parent.location'], /^erro:SecurityError/, 'o projeto não troca a caixa por outra página');
  assert.equal(r['window.open'], 'null', 'sem allow-popups, window.open não abre nada');
  // O frame-src 'none' da caixa barra a navegação do projeto para fora, e a caixa ainda avisa o Studio (rede de
  // segurança: o Studio fecha a caixa, Tarefa 4.3).
  await esperarMensagem(page, 'fora');
  await page.waitForTimeout(500);
  assert.ok(!pedidosFora.includes('nav'), 'a navegação para fora não saiu');
  // Medida, não promessa: fetch e imagem ainda saem. Quem os bloqueia é a CSP da página montada (PR 5, connect-src).
  assert.deepEqual([...new Set(pedidosFora)].sort(), ['fetch', 'img'], 'o que saiu para fora (anotado em docs/LIMITES.md)');
  assert.ok(!pedidosFora.includes('top') && !pedidosFora.includes('parent') && !pedidosFora.includes('open'));
  await page.close();
}));

/* ---------- Tarefas 4.2 e 4.3: o Studio de verdade em 127.0.0.1 e a caixa em localhost (outro site) ---------- */
const fixture = n => readFileSync(new URL(`./fixtures/interativo/${n}`, import.meta.url), 'utf8');
const REPO = {
  'index.html': '<!doctype html><title>Início</title><body><h1>Início</h1><a href="sobre.html">Sobre</a></body>',
  'sobre.html': '<!doctype html><title>Sobre</title><body><h1>Sobre nós</h1><a href="index.html">Voltar</a></body>',
  'aba.html': `<!doctype html><title>Aba</title><head><script src="js/app.js"></script></head><body><h1 id="t">Antes</h1>
    <button id="b" onclick="document.getElementById('t').textContent='Depois'">Trocar</button>
    <a id="dentro" href="sobre.html">Sobre</a> <a id="fora" href="https://fora.exemplo/x">Fora</a> <a id="falta" href="nao-existe.html">Falta</a>
    <a id="aba" href="#" onclick="document.getElementById('t').textContent='Aba 2'; return false">Aba 2</a>
    <a id="parada" href="sobre.html">Parada</a> <a id="ancora" href="#longe">Longe</a> <a id="mesma" href="aba.html#longe">Longe 2</a>
    <form id="f"><input name="tarefa" value="comprar pão"><button id="add">Adicionar</button></form><ul id="lista"></ul>
    <p id="longe" style="margin-top:3000px">Longe</p>
    <script>App.init();</script></body>`,
  'js/app.js': `const App = { init() {
    localStorage.setItem('a', '1'); localStorage.b = 2; document.cookie = 'x=1';
    document.body.dataset.guarda = [localStorage.getItem('a'), localStorage.b, localStorage.length, Object.keys(localStorage), localStorage.getItem('nada')].join('|');
    document.getElementById('parada').onclick = e => { e.stopPropagation(); e.preventDefault(); document.getElementById('t').textContent = 'Parada'; };
    document.getElementById('f').onsubmit = e => { e.preventDefault(); const li = document.createElement('li'); li.textContent = e.target.tarefa.value; document.getElementById('lista').append(li); };
  } }; const texto = '</scr' + 'ipt>';`,
  'cdn.html': `<!doctype html><head><script src="https://cdn.exemplo/x.js"></script><script type="module">import x from './x.js';</script>
    <script type="application/json" id="dados">{"a":1}</script></head><body><p id="p">x</p><script type="module" src="js/comentario.js"></script></body>`,
  'js/comentario.js': "document.getElementById('p').textContent = '<!-- <script>ok</script>';",
  'rede.html': `<!doctype html><body><p>Rede</p><form action="__FORA__?form"><button id="envia">Enviar</button></form>
    <script>fetch('__FORA__?fetch').catch(() => { document.body.dataset.fetch = 'barrado'; });</script></body>`,
  'fuga.html': '<!doctype html><body><p>Fuga</p><script>setTimeout(() => { location.href = "__FORA__?nav"; }, 1200);</script></body>',
  'falsa.html': `<!doctype html><body><p>Falsa</p><script>parent.postMessage({ de: 'caixa', tipo: 'fora' }, '*'); parent.postMessage({ tipo: 'fora' }, '*');
    parent.postMessage({ tipo: 'captura', nonce: 'x', json: '{}' }, '*');</script></body>`,
  'grande.html': `<!doctype html><body><p>Grande</p><script>JSON.stringify = () => 'x'.repeat(9 * 1024 * 1024);</script></body>`,
  'pesada.html': `<!doctype html><body><p>Pesada</p>${'<script src="js/peso.js"></script>'.repeat(5)}</body>`,
  'js/peso.js': '//' + 'x'.repeat(2 * 1024 * 1024),
  'ordem.html': '<!doctype html><head><script defer src="js/ordem.js"></script></head><body><p id="p">-</p><script>window.CONFIG = "config";</script></body>',
  'js/ordem.js': 'document.getElementById("p").textContent = window.CONFIG;',
  'trava.html': fixture('trava.html'),
};
// Uma captura feita à mão pelo projeto, com tudo que não pode chegar ao Studio
REPO['forjada.html'] = `<!doctype html><body><p>Forjada</p><script>
  const mau = '<img src=x onerror="window.X=1">';
  const p = { text: 'oi', src: 'javascript:window.X=1', link: 'outra', fill: { type: 'solid', c1: '#fff' } };
  const json = JSON.stringify({ editorTelasCaptura: 1, url: 'https://outro/', base: 'https://outro/', fontLinks: ['https://mal.exemplo/x.css'],
    screen: { name: mau, w: 1440, h: 900, fill: {}, els: [{ id: '"><img src=x onerror="window.X=1">', kind: 'image', name: mau, x: 0, y: 0, w: 10, h: 10, p }, { kind: mau, p }] } });
  JSON.stringify = () => json;   // a captura da ponte passa a devolver a forjada
</script></body>`;

const doStudio = (nome, fn, opcoes = {}) => test(nome, async () => {
  pedidosFora = [];
  const repo = Object.fromEntries(Object.entries(REPO).map(([k, v]) => [k, v.replaceAll('__FORA__', fora.url)]));
  const ctx = await abrirEstudio({ url: srv.url + '/editor-telas/', args: ['--site-per-process'], ...opcoes });
  try {
    await simularGithub(ctx.page, { repo });
    await ctx.page.click('#top [data-act=open]'); await ctx.page.click('#mbox [data-act=github]');
    await ctx.page.fill('#ghRepo', 'dono/site'); await ctx.page.click('[data-act=ghlist]'); await ctx.page.waitForSelector('.ghrow');
    await fn(ctx.page, ctx);
  } finally { await ctx.browser.close(); }
});
const projeto = page => page.frameLocator('#interativo iframe').frameLocator('iframe');
async function abrirNaCaixa(page, caminho) {
  await page.$$eval('#ghOut input[data-p]', (is, c) => is.forEach(i => { i.checked = i.dataset.p === c; }), caminho);
  await page.click('[data-act=ghinterativo]'); await page.check('#ghEntendi'); await page.click('[data-act=ghabrir]');
  await page.waitForFunction(c => document.querySelector('#itCaminho').textContent === c && INTERATIVO.viveu, caminho);
}
const capturar = async page => { await page.click('[data-it=capturar]'); await page.waitForFunction(() => !INTERATIVO.pedido); };
const fechou = (page, re, timeout) => page.waitForFunction(r => !interativoAberto() && new RegExp(r).test(document.querySelector('#ghStatus').textContent), re, { timeout });
const montar = (page, caminho, op) => page.evaluate(async ([c, op]) => {
  try { return { html: await ghMontar(GH.g, c, op), falhas: GH.g.falhas }; } catch (e) { return { erro: e.message }; }
}, [caminho, op]);

doStudio('montar_sem_opcoes_igual: sem scripts nada muda; com captura entra só o captura.js', async page => {
  const a = (await montar(page, 'aba.html')).html, b = (await montar(page, 'aba.html', {})).html, c = (await montar(page, 'aba.html', { captura: true })).html;
  assert.equal(a, b);
  assert.equal(c.replace('<script src="captura.js"></script>', ''), a);
  assert.doesNotMatch(a, /<script|onclick/);
});

doStudio('montar_com_scripts: CSP em primeiro, scripts no fim e em ordem, nada externo, limite de 8 MB', async page => {
  const r = await montar(page, 'aba.html', { scripts: true });
  const d = await page.evaluate(html => {
    const d = new DOMParser().parseFromString(html, 'text/html'), m = d.head.firstElementChild;
    return { eq: m.getAttribute('http-equiv'), csp: m.getAttribute('content'), srcs: d.querySelectorAll('script[src]').length, fim: [...d.body.children].slice(-2).map(n => n.tagName + ':' + n.textContent.slice(0, 11)) };
  }, r.html);
  assert.equal(d.eq, 'Content-Security-Policy');
  assert.equal(d.csp, "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https:; img-src data: blob: https:; font-src data: https:; media-src data: blob:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'");
  assert.deepEqual(d.fim, ['SCRIPT:const App =', 'SCRIPT:App.init();']);
  assert.equal(d.srcs, 0);
  const cdn = await montar(page, 'cdn.html', { scripts: true });
  assert.deepEqual(cdn.falhas, ['https://cdn.exemplo/x.js (script externo bloqueado)', 'módulo na página (módulo com import não roda)']);
  assert.match(cdn.html, /<script type="application\/json" id="dados">/, 'script de dados fica');
  assert.equal((await montar(page, 'pesada.html', { scripts: true })).erro, 'Esta página passa de 8 MB montada e não abre no modo interativo.');
});

doStudio('autorizacao: só roda depois de marcar, e reabrir o diálogo pede de novo', async (page, { erros }) => {
  await page.click('[data-act=ghinterativo]');
  assert.ok(await page.isDisabled('[data-act=ghabrir]'));
  assert.equal(await page.locator('#interativo iframe').count(), 0);
  await abrirNaCaixa(page, 'aba.html');
  assert.equal(await page.locator('#interativo iframe').count(), 1);
  await page.click('[data-it=fechar]');
  assert.equal(await page.locator('#interativo iframe').count(), 0);
  assert.ok(await page.isVisible('#ghEntendi') && await page.isChecked('#ghEntendi'), 'volta ao diálogo, ainda autorizado');
  await page.click('#mbox [data-act=close]');
  await page.click('#top [data-act=open]'); await page.click('#mbox [data-act=github]');
  assert.equal(await page.locator('#ghEntendi').count(), 0);
  assert.deepEqual(erros, []);
});

doStudio('captura_de_estado: usa a página, captura o que está na tela e conta os estados', async (page, { erros }) => {
  await abrirNaCaixa(page, 'aba.html');
  const p = projeto(page);
  assert.equal(await p.locator('body').getAttribute('data-guarda'), '1|2|2|a,b|', 'localStorage em memória');
  await p.locator('#b').click();
  await p.locator('#add').click();   // formulário tratado por JS
  await capturar(page);
  await page.waitForFunction(() => document.querySelector('#toast').textContent === 'Tela "site · aba.html · estado 1" adicionada');
  await p.locator('#aba').click(); await capturar(page);
  const t = await page.evaluate(() => project.screens.slice(-2).map(s => ({ nome: s.name, w: s.w, origem: s.origem, original: !!s.original, textos: s.els.map(e => e.p.text), hrefs: s.els.map(e => e.p.href) })));
  assert.deepEqual(t.map(s => s.nome), ['site · aba.html · estado 1', 'site · aba.html · estado 2']);
  assert.ok(t[0].textos.includes('Depois') && t[0].textos.includes('comprar pão') && !t[0].textos.includes('Antes'));
  assert.ok(t[1].textos.includes('Aba 2'), 'link com return false é da página, não navega');
  assert.ok(t[0].hrefs.includes('sobre.html') && t[0].original && t[0].w === 1440);
  assert.deepEqual(t[0].origem, { url: 'https://github.com/dono/site/blob/main/aba.html', repo: 'dono/site@main', caminho: 'aba.html', estado: 1 });
  assert.ok(await page.evaluate(() => interativoAberto()));
  await page.selectOption('#itLargura', '390'); await p.locator('#b').click(); await capturar(page);
  assert.equal(await page.evaluate(() => project.screens.at(-1).w), 390);
  assert.deepEqual(erros, []);
});

doStudio('navegar_dentro: link interno abre na caixa; para fora, que falta, âncora e link da própria página não navegam', async page => {
  const saiu = []; page.on('request', r => /fora\.exemplo/.test(r.url()) && saiu.push(r.url()));
  await abrirNaCaixa(page, 'aba.html');
  const p = projeto(page), status = re => page.waitForFunction(r => new RegExp(r).test(document.querySelector('#itStatus').textContent), re);
  await p.locator('#fora').click(); await status('^Link para fora do projeto: não abre aqui\\.$');
  await p.locator('#falta').click(); await status('não leva a uma página .html do repositório: nao-existe\\.html');
  await p.locator('#parada').click(); await p.getByText('Parada', { exact: true }).first().waitFor();
  assert.equal(await p.locator('#t').textContent(), 'Parada');
  await p.locator('#ancora').click();
  await page.waitForTimeout(1500);
  assert.ok(await p.locator('html').evaluate(h => h.scrollTop) > 1000, 'a âncora rola a página');
  assert.equal(await page.textContent('#itCaminho'), 'aba.html');
  await p.locator('html').evaluate(h => { h.scrollTop = 0; }); await p.locator('#mesma').click(); await page.waitForTimeout(800);
  assert.equal(await p.locator('#t').textContent(), 'Parada', 'link para a própria página com âncora não perde o estado');
  assert.ok(await p.locator('html').evaluate(h => h.scrollTop) > 1000);
  await p.locator('#dentro').click();
  await page.waitForFunction(() => document.querySelector('#itCaminho').textContent === 'sobre.html');
  await p.getByText('Sobre nós').waitFor();
  assert.ok(await page.evaluate(() => interativoAberto()));
  assert.deepEqual(saiu, []);
});

doStudio('rede: fetch e envio de formulário não saem, e o envio barrado não fecha a caixa', async page => {
  await abrirNaCaixa(page, 'rede.html');
  await projeto(page).locator('body[data-fetch=barrado]').waitFor();
  await projeto(page).locator('#envia').click();
  await page.waitForFunction(() => document.querySelector('#itStatus').textContent === 'Envio de formulário não funciona aqui.');
  await page.waitForTimeout(1000);
  assert.deepEqual(pedidosFora, []);
  assert.ok(await page.evaluate(() => interativoAberto()));
});

doStudio('modulo_e_comentario: módulo sem import roda, e "<!-- <script>" no texto não quebra a página', async page => {
  await abrirNaCaixa(page, 'cdn.html');
  await projeto(page).getByText('<!-- <script>ok</script>').waitFor();
  assert.match(await page.textContent('#itStatus'), /2 recurso\(s\) não carregaram: https:\/\/cdn\.exemplo\/x\.js/);
});

doStudio('navegacao_sozinha_fecha: o projeto que sai sozinho é fechado, e o pedido não sai', async page => {
  await abrirNaCaixa(page, 'fuga.html');
  await fechou(page, 'tentou abrir outro endereço', 8000);
  assert.deepEqual(pedidosFora, []);
});

doStudio('vigia: projeto travado fecha sozinho, com o Studio respondendo', async page => {
  await abrirNaCaixa(page, 'trava.html');
  const t0 = Date.now();
  await fechou(page, 'parou de responder', 12000);
  assert.ok(Date.now() - t0 < 10000);
  assert.equal(await page.locator('#interativo iframe').count(), 0);
});

doStudio('caixa_fora_do_ar: diz que não abriu, em vez de culpar o projeto', async page => {
  await page.evaluate(() => { CAIXA_URL = CAIXA_URL.replace('/caixa/', '/nao-existe/'); });
  await page.$$eval('#ghOut input[data-p]', is => is.forEach(i => { i.checked = i.dataset.p === 'aba.html'; }));
  await page.click('[data-act=ghinterativo]'); await page.check('#ghEntendi'); await page.click('[data-act=ghabrir]');
  await fechou(page, 'Não consegui abrir a prévia interativa', 12000);
});

doStudio('mensagem_sem_pedido_ignorada: captura não pedida, aviso falso da caixa e mensagem do próprio Studio', async page => {
  const antes = await page.evaluate(() => project.screens.length);
  await abrirNaCaixa(page, 'falsa.html');
  await page.evaluate(() => { postMessage({ de: 'caixa', tipo: 'fora' }, '*'); postMessage({ de: 'projeto', m: { tipo: 'captura', json: '{}' } }, '*'); });
  await page.waitForTimeout(1000);
  assert.ok(await page.evaluate(() => interativoAberto()), 'o projeto não se passa pela caixa');
  assert.equal(await page.evaluate(() => project.screens.length), antes);
});

doStudio('captura_grande_recusada', async page => {
  const antes = await page.evaluate(() => project.screens.length);
  await abrirNaCaixa(page, 'grande.html'); await capturar(page);
  await page.waitForFunction(() => document.querySelector('#itStatus').textContent === 'A captura passou do tamanho máximo (8 MB).');
  assert.equal(await page.evaluate(() => project.screens.length), antes);
});

doStudio('captura_forjada_limpa: nada do que o projeto forja roda ou sai do Studio', async page => {
  const saiu = []; page.on('request', r => /mal\.exemplo/.test(r.url()) && saiu.push(r.url()));
  await abrirNaCaixa(page, 'forjada.html'); await capturar(page);
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const s = project.screens.at(-1); return { n: s.els.length, src: s.els[0].p.src, id: s.els[0].id, link: s.els[0].p.link, origem: s.origem, links: project.fontLinks || [], X: window.X }; });
  assert.equal(r.n, 1); assert.equal(r.src, ''); assert.match(r.id, /^[\w-]+$/); assert.equal(r.link, '');
  assert.equal(r.origem.url, 'https://github.com/dono/site/blob/main/forjada.html'); assert.equal(r.origem.base, undefined);
  assert.equal(r.X, undefined); assert.ok(!r.links.some(l => /mal\.exemplo/.test(l))); assert.deepEqual(saiu, []);
});

doStudio('estados_nao_ambiguos: o link vai para a tela importada; só com estados repetidos, não liga', async page => {
  const linkDaInicial = () => page.evaluate(() => { const i = project.screens.find(s => s.origem?.caminho === 'index.html'); const alvo = i.els.find(e => e.p.href === 'sobre.html').p.link; return project.screens.find(s => s.id === alvo)?.name || ''; });
  await page.$$eval('#ghOut input[data-p]', is => is.forEach(i => { i.checked = ['index.html', 'sobre.html'].includes(i.dataset.p); }));
  await page.click('[data-act=ghimport]'); await page.waitForFunction(() => project.screens.filter(s => s.origem).length === 2 && !GH.busy);
  if (!await page.isVisible('#ghOut')) { await page.click('#top [data-act=open]'); await page.click('#mbox [data-act=github]'); await page.click('[data-act=ghlist]'); await page.waitForSelector('.ghrow'); }
  await abrirNaCaixa(page, 'sobre.html'); await capturar(page); await capturar(page);
  assert.equal(await page.evaluate(() => project.screens.filter(s => s.origem?.estado).length), 2);
  assert.equal(await linkDaInicial(), 'site · sobre.html');
  await page.evaluate(() => { project.screens = project.screens.filter(s => s.name !== 'site · sobre.html'); ligarLinks(project.screens, resolverGithub(INTERATIVO.g)); });
  assert.equal(await linkDaInicial(), '');
});

doStudio('caixa_recusa_outra_origem: uma página de fora da lista não consegue usar a caixa', async (page, { browser }) => {
  const outro = await subirServidor(raiz), p = await browser.newPage();
  try {
    await p.goto(outro.url.replace('127.0.0.1', 'localhost') + '/test/fixtures/interativo/pai.html?caixa=' + encodeURIComponent(`http://localhost:${porta()}/caixa/`) + '&pagina=' + encodeURIComponent('/test/fixtures/interativo/trava.html'));
    await p.waitForTimeout(1500);
    assert.equal(p.frames().filter(f => f.url() === 'about:srcdoc').length, 0);
    assert.ok(p.frames().some(f => f.url().startsWith(`http://localhost:${porta()}/caixa/`)), 'a caixa abriu; foi ela que recusou');
  } finally { await outro.fechar(); }
});

// Capturas que o projeto forja (trocando o JSON.stringify da página): cada uma já passou da limpeza uma vez
const forjar = (page, screen) => projeto(page).locator('body').evaluate((b, s) => { JSON.stringify = () => '{"editorTelasCaptura":1,"screen":' + s + '}'; }, screen);
const EL = p => `{"kind":"text","name":"t","x":0,"y":0,"w":50,"h":20,"p":${p}}`;

doStudio('captura_forjada_proto: valor escondido em __proto__ não chega ao canvas nem ao HTML exportado', async page => {
  await abrirNaCaixa(page, 'aba.html');
  await forjar(page, `{"w":1440,"h":900,"els":[${EL('{"text":"oi","__proto__":{"strokeW":1,"strokeC":"red}</style><script>window.X=1</script>","html":"<img src=x onerror=1>"}}')}]}`);
  await capturar(page);
  const r = await page.evaluate(() => ({ html: exportHTML(project.screens.at(-1).id), nome: project.screens.at(-1).name, herdado: project.screens.at(-1).els[0].p.strokeC }));
  assert.match(r.nome, /estado 1/); assert.equal(r.herdado, undefined);
  assert.doesNotMatch(r.html, /window\.X=1|onerror/);
});

doStudio('captura_forjada_tamanho: tela sem tamanho válido é recusada e o projeto abre de novo inteiro', async page => {
  await page.evaluate(() => { project.name = 'MEU TRABALHO'; commit(); });
  await abrirNaCaixa(page, 'aba.html');
  for (const wh of ['"w":1440,"h":"abc"', '"w":1e999,"h":900', '"w":1440']) {
    await forjar(page, `{${wh},"els":[${EL('{"text":"oi"}')}]}`); await capturar(page);
    assert.match(await page.textContent('#itStatus'), /Não consegui capturar/, wh);
  }
  await page.waitForTimeout(600); await page.reload(); await page.waitForSelector('body[data-pronto]');
  assert.equal(await page.evaluate(() => project.name), 'MEU TRABALHO');
});

doStudio('captura_forjada_tipo: valor de tipo errado não derruba o desenho', async (page, { erros }) => {
  await abrirNaCaixa(page, 'aba.html');
  await forjar(page, `{"w":1440,"h":900,"els":[${EL('{"text":7,"color":{"a":1},"shadow":{"on":true,"c":null},"fill":{"type":"linear","c1":"#fff","c2":"#000","stops":"abc"}}')},{"kind":"image","name":"i","x":0,"y":0,"w":9,"h":9,"p":{"src":5}},{"kind":"shape","p":{"shape":"star","points":1e6}}]}`);
  await capturar(page);
  assert.equal(await page.evaluate(() => { const S = project.screens.at(-1); render(); exportHTML(); for (const e of S.els) { sel = [e.id]; afterSel(); } return S.els.map(e => e.p.text ?? e.kind).join(); }), '7,image', 'desenha, exporta, seleciona; forma não é tipo de captura');
  assert.deepEqual(erros, []);
});

doStudio('captura_forjada_css: quebra de página na imagem do fundo não abre outra declaração', async page => {
  await abrirNaCaixa(page, 'aba.html');
  await forjar(page, `{"w":1440,"h":900,"els":[${EL(JSON.stringify({ text: 'oi', fill: { type: 'image', src: '\f);position:fixed;} body{color:rgb(9,9,9)} .x{y:url(' } }))}]}`);
  await capturar(page);
  const r = await page.evaluate(() => { const S = project.screens.at(-1), st = document.createElement('style'); st.textContent = exportHTML(S.id).match(/<style>([^]*?)<\/style>/)[1]; document.head.append(st);
    const regras = [...st.sheet.cssRules].map(x => x.cssText); st.remove();
    return { nome: S.name, pos: getComputedStyle(document.querySelector(`#els [data-id="${S.els[0].id}"]`)).position, mau: regras.some(x => /^body.*rgb\(9, 9, 9\)/.test(x)) }; });
  assert.match(r.nome, /estado 1/); assert.equal(r.pos, 'absolute'); assert.equal(r.mau, false);
});

doStudio('captura_recusada_nao_deixa_rastro: fontes de uma captura recusada não ficam no projeto', async page => {
  await abrirNaCaixa(page, 'aba.html');
  await projeto(page).locator('body').evaluate(() => { JSON.stringify = () => '{"editorTelasCaptura":1,"fontLinks":["https://fonts.bunny.net/css?family=zz"],"screen":{"w":1440,"h":900,"els":[]}}'; });
  await capturar(page);
  assert.match(await page.textContent('#itStatus'), /nada visível/);
  assert.ok(!(await page.evaluate(() => project.fontLinks || [])).some(l => /zz/.test(l)));
});

doStudio('esc_volta_ao_dialogo: Esc fecha só o painel', async page => {
  await abrirNaCaixa(page, 'aba.html');
  await page.focus('[data-it=fechar]'); await page.keyboard.press('Escape');
  assert.ok(!await page.evaluate(() => interativoAberto())); assert.ok(await page.isVisible('#ghEntendi'));
});

doStudio('fechar_no_meio: fechar durante a montagem ou a captura não deixa resposta velha agir', async (page, { erros }) => {
  const antes = await page.evaluate(() => project.screens.length);
  await abrirNaCaixa(page, 'aba.html');
  await page.evaluate(() => { capturarInterativo(); fecharInterativo(); });
  await page.evaluate(() => { abrirInterativo(GH.g, 'aba.html'); fecharInterativo(); });
  await page.waitForTimeout(1500);
  assert.equal(await page.evaluate(() => project.screens.length), antes);
  assert.equal(await page.locator('#interativo iframe').count(), 0); assert.equal(await page.textContent('#ghStatus'), ''); assert.deepEqual(erros, []);
});

doStudio('enxurrada: o Studio continua respondendo, e navegar em laço abre no máximo uma página por segundo', async page => {
  await abrirNaCaixa(page, 'aba.html');
  const pedidos = []; page.on('request', r => /raw\.github.*\.html/.test(r.url()) && pedidos.push(r.url()));
  await projeto(page).locator('body').evaluate(() => { const t = 'x'.repeat(5e6); setInterval(() => { parent.postMessage({ tipo: 'lixo', t }, '*'); parent.postMessage({ tipo: 'navegar', href: 'nao.html' + t }, '*'); }, 50); });
  let pior = 0;
  for (let i = 0; i < 20; i++) { const t0 = Date.now(); await page.evaluate(() => 1); pior = Math.max(pior, Date.now() - t0); await page.waitForTimeout(100); }
  assert.ok(pior < 1000, `o Studio demorou ${pior} ms`);
  await page.evaluate(async () => { for (let i = 0; i < 30; i++) { carregarInterativo(i % 2 ? 'aba.html' : 'sobre.html'); await new Promise(ok => setTimeout(ok, 100)); } });
  assert.ok(pedidos.length <= 5, `${pedidos.length} páginas em 3 s`);
});

doStudio('ordem_do_defer: script com defer roda depois dos scripts da página, como no navegador', async page => {
  await abrirNaCaixa(page, 'ordem.html');
  assert.equal(await projeto(page).locator('#p').textContent(), 'config');
});

doStudio('largura_com_barra: com barra de rolagem visível, a tela sai com a largura escolhida', async page => {
  await abrirNaCaixa(page, 'aba.html'); await capturar(page);
  assert.equal(await page.evaluate(() => project.screens.at(-1).w), 1440);
}, { semPadrao: ['--hide-scrollbars'] });

doStudio('celular: em 390 px o aviso e o painel cabem na tela', async page => {
  await page.click('[data-act=ghinterativo]');
  let r = await nadaForaDaCaixa(page, '#mbox'); assert.deepEqual(r.fora, []); assert.ok(!r.rolaPagina);
  await abrirNaCaixa(page, 'aba.html');
  r = await nadaForaDaCaixa(page, '#interativo'); assert.ok(r.cabe && !r.rolaPagina);
  // o .involucro recorta o iframe de 1440 px, que aparece reduzido por transform: confere o tamanho que se vê
  assert.deepEqual(r.fora.filter(n => n !== 'div.involucro'), []);
  const [f, inv] = await page.evaluate(() => ['iframe', '.involucro'].map(q => { const b = document.querySelector('#itVista ' + q).getBoundingClientRect(); return [b.width, b.height]; }));
  assert.ok(f[0] <= inv[0] + 1 && f[1] <= inv[1] + 1 && f[0] > 300, `iframe ${f} em ${inv}`);
}, { largura: 390, altura: 844 });
