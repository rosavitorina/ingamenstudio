// Importar por link no Studio, com o servidor simulado: sucesso, contador, limite, fila e falhas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio } from './helpers/estudio.js';

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const CAPTURA = { editorTelasCaptura: 1, url: 'https://site.exemplo/', fontLinks: [], fontFaces: [], limite: false,
  screen: { name: 'Página de teste', w: 390, h: 600, fill: { type: 'solid', c1: '#ffffff' }, els: [{ kind: 'text', tag: 'h1', name: 'h1', x: 10, y: 10, w: 300, h: 40, p: { text: 'Veio pelo link', size: 30, color: '#000000' } }] } };

// `respostas`: fila de [status, corpo] para os POST; o GET devolve `restantes`.
async function simular(page, { restantes = 10, respostas = [] } = {}) {
  const pedidos = [];
  await page.route(/\/api\/importar/, route => {
    const req = route.request();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    if (req.method() === 'GET') return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify({ restantes, limite: 10 }) });
    pedidos.push(JSON.parse(req.postData()));
    const [status, corpo] = respostas.shift() || [500, {}];
    return route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(corpo) });
  });
  return pedidos;
}
const abrirPorLink = async page => { await page.click('#top [data-act=open]'); await page.click('#mbox [data-act=capture]'); };
async function comEstudio(opcoes, fn) {
  const ctx = await abrirEstudio();
  try {
    const pedidos = await simular(ctx.page, opcoes);
    if (opcoes.arquivo) { await abrirPorLink(ctx.page); await fn({ ...ctx, pedidos }); assert.deepEqual(ctx.erros, []); return; }
    // o teste abre o estúdio como arquivo; aponta para um servidor simulado e faz a espera da fila andar rápido
    await ctx.page.evaluate(() => { LINK.api = 'https://site.teste/api/importar'; LINK.passo = 5; });
    await abrirPorLink(ctx.page);
    await fn({ ...ctx, pedidos });
    assert.deepEqual(ctx.erros, []);
  } finally { await ctx.browser.close(); }
}
const aviso = page => page.textContent('#linkResto');
const importar = async (page, link, largura) => { await page.fill('#linkUrl', link); if (largura) await page.selectOption('#linkLarg', largura); await page.click('#linkBtn'); };

test('a janela mostra quantas importações restam hoje', () => comEstudio({ restantes: 7 }, async ({ page }) => {
  await page.waitForFunction(() => /7 importações restantes hoje/.test(document.querySelector('#linkResto').textContent));
  assert.match(await page.textContent('#mbox'), /Importar por link/);
  assert.equal(await page.locator('#bmLink').count(), 0, 'o favorito fica só em Navegar e capturar');
}));

test('favorito: o nome arrastado é "✿ CAPTURAR", com a marca sem fundo e na cor do texto', () => comEstudio({}, async ({ page }) => {
  await page.evaluate(() => showNavegar());
  const b = await page.$eval('#bmLink', a => ({ nome: a.innerText.replace(/\s+/g, ' ').trim(), href: a.href.slice(0, 11), svg: !!a.querySelector('svg'), rect: !!a.querySelector('svg rect'), cor: getComputedStyle(a.querySelector('svg g')).fill, texto: getComputedStyle(a).color, flor: a.querySelector('.bm-flor').getBoundingClientRect().width }));
  assert.deepEqual(b, { nome: '✿ CAPTURAR', href: 'javascript:', svg: true, rect: false, cor: b.texto, texto: 'rgb(26, 18, 22)', flor: 0 });
}));

test('Importar → Navegar e capturar tem janela própria, sem o importar por link, e começa pelo título', () => comEstudio({}, async ({ page }) => {
  await page.click('#mbox [data-act=close]'); await page.click('#top [data-act=open]'); await page.click('#mbox [data-act=navegar]');
  await page.waitForFunction(() => document.activeElement.hasAttribute('data-foco'), null, { timeout: 2000 });
  assert.equal(await page.locator('#linkUrl').count(), 0);
  assert.deepEqual(await page.$$eval('#mbox .passos h3', h => h.map(x => x.textContent)), ['Guarde o botão nos favoritos', 'Abra o site e deixe a tela como você quer', 'Clique em CAPTURAR nos favoritos', 'Volte aqui e traga a captura']);
  assert.match(await page.textContent('#mbox'), /Por exemplo: com um menu aberto/);
  const [t, m] = await page.evaluate(() => [document.querySelector('#bmLink').getBoundingClientRect(), document.querySelector('#mbox').getBoundingClientRect()].map(r => ({ y: r.y, b: r.bottom })));
  assert.ok(t.y >= m.y && t.b <= m.b, 'o botão CAPTURAR está à vista');
}));

test('importar por link cria a tela, na largura escolhida, e fecha a janela', () => comEstudio({ respostas: [[200, { captura: CAPTURA, restantes: 9 }]] }, async ({ page, pedidos }) => {
  const antes = await page.evaluate(() => project.screens.length);
  await importar(page, 'https://site.exemplo/pagina', '390');
  await page.waitForFunction(n => project.screens.length === n + 1, antes);
  assert.deepEqual(pedidos, [{ url: 'https://site.exemplo/pagina', largura: 390 }]);
  assert.deepEqual(await page.evaluate(() => ({ nome: scr().name, w: scr().w, texto: scr().els[0].p.text })), { nome: 'Captura · Página de teste', w: 390, texto: 'Veio pelo link' });
  assert.equal(await page.evaluate(() => document.querySelector('#modal').classList.contains('on')), false);
}));

test('link sem https:// ganha o prefixo; texto que não é link nem chega ao servidor', () => comEstudio({ respostas: [[200, { captura: CAPTURA, restantes: 9 }]] }, async ({ page, pedidos }) => {
  await importar(page, 'isso não é link');
  assert.match(await aviso(page), /Cole o link completo/); assert.equal(await page.getAttribute('#linkUrl', 'aria-invalid'), 'true'); assert.equal(pedidos.length, 0);
  await page.fill('#linkUrl', 'site.exemplo/pagina'); await page.press('#linkUrl', 'Enter');
  await page.waitForFunction(() => !document.querySelector('#modal').classList.contains('on'));
  assert.deepEqual(pedidos, [{ url: 'https://site.exemplo/pagina', largura: 1280 }]);
}));

test('limite do dia: avisa e não cria tela', () => comEstudio({ restantes: 0, respostas: [[429, { erro: 'limite', restantes: 0 }]] }, async ({ page }) => {
  const antes = await page.evaluate(() => project.screens.length);
  await importar(page, 'https://site.exemplo/');
  await page.waitForFunction(() => /10 importações de hoje/.test(document.querySelector('#linkResto').textContent));
  assert.equal(await page.evaluate(() => project.screens.length), antes);
  assert.equal(await page.isDisabled('#linkBtn'), false);
}));

test('fila: espera, tenta de novo sozinho e importa', () => comEstudio({ respostas: [[429, { erro: 'fila', espera: 3, restantes: 10 }], [200, { captura: CAPTURA, restantes: 9 }]] }, async ({ page, pedidos }) => {
  await page.evaluate(() => { LINK.passo = 200; });   // devagar o bastante para o aviso da fila ser visto
  await importar(page, 'https://site.exemplo/');
  await page.waitForFunction(() => /Na fila/.test(document.querySelector('#linkResto')?.textContent || ''));
  await page.waitForFunction(() => !document.querySelector('#modal').classList.contains('on'));
  assert.equal(pedidos.length, 2);
}));

test('fila que não anda: desiste depois de 3 tentativas', () => comEstudio({ respostas: [1, 2, 3].map(() => [429, { erro: 'fila', espera: 2, restantes: 10 }]) }, async ({ page, pedidos }) => {
  await importar(page, 'https://site.exemplo/');
  await page.waitForFunction(() => /servidor está ocupado/.test(document.querySelector('#linkResto').textContent));
  assert.equal(pedidos.length, 3); assert.match(await aviso(page), /10 importações restantes hoje/);
}));

test('página que não abre e servidor fora do ar têm aviso próprio', () => comEstudio({ respostas: [[502, { erro: 'pagina', restantes: 4 }]] }, async ({ page }) => {
  await importar(page, 'https://site.exemplo/');
  await page.waitForFunction(() => /A página não abriu/.test(document.querySelector('#linkResto').textContent));
  assert.match(await aviso(page), /4 importações restantes hoje/);
  await page.unroute(/\/api\/importar/); await page.route(/\/api\/importar/, r => r.abort());
  await page.click('#linkBtn');
  await page.waitForFunction(() => /Não deu para falar com o servidor/.test(document.querySelector('#linkResto').textContent));
}));

test('aberto direto do computador (file://): explica que só funciona no site', () => comEstudio({ arquivo: true }, async ({ page, pedidos }) => {
  assert.match(await aviso(page), /só funciona no site publicado/);
  await importar(page, 'https://site.exemplo/');
  assert.match(await aviso(page), /só funciona no site publicado/); assert.equal(pedidos.length, 0);
}));

test('resposta que não é JSON tem aviso próprio; janela reaberta no meio mantém o botão travado', () => comEstudio({}, async ({ page }) => {
  await page.unroute(/\/api\/importar/);
  let soltar; const espera = new Promise(r => { soltar = r; });
  await page.route(/\/api\/importar/, async route => { if (route.request().method() !== 'POST') return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '{"restantes":5}' }); await espera; return route.fulfill({ status: 500, headers: CORS, contentType: 'text/html', body: '<h1>erro</h1>' }); });
  await importar(page, 'https://site.exemplo/');
  await page.evaluate(() => showCapture());
  assert.equal(await page.isDisabled('#linkBtn'), true);
  soltar();
  await page.waitForFunction(() => /não conseguiu terminar/.test(document.querySelector('#linkResto').textContent));
  assert.equal(await page.isDisabled('#linkBtn'), false);
}));

test('sem internet: avisa em vez de tentar', () => comEstudio({}, async ({ page, pedidos }) => {
  await page.context().setOffline(true);
  await importar(page, 'https://site.exemplo/');
  assert.match(await aviso(page), /precisa de internet/); assert.equal(pedidos.length, 0);
}));

test('a contagem de restantes que chega atrasada não apaga o aviso de erro', () => comEstudio({}, async ({ page }) => {
  await page.unroute(/\/api\/importar/);
  let soltarGet; const get = new Promise(r => { soltarGet = r; });
  await page.route(/\/api\/importar/, async route => {
    if (route.request().method() !== 'POST') { await get; return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: '{"restantes":5}' }); }
    return route.fulfill({ status: 500, headers: CORS, contentType: 'text/html', body: '<h1>erro</h1>' });
  });
  await page.evaluate(() => showCapture());                 // pede a contagem (fica presa)
  await importar(page, 'https://site.exemplo/');            // a importação falha antes da contagem chegar
  await page.waitForFunction(() => /não conseguiu terminar/.test(document.querySelector('#linkResto').textContent));
  soltarGet(); await page.waitForTimeout(300);              // agora a contagem chega
  assert.match(await page.textContent('#linkResto'), /não conseguiu terminar/);
}));

test('duas páginas do mesmo site importadas por link: o link da primeira liga com a segunda', async () => {
  const cap = (url, els) => ({ captura: { editorTelasCaptura: 1, url, screen: { name: url, w: 390, h: 600, fill: { type: 'solid', c1: '#ffffff' }, els } }, restantes: 9 });
  const el = href => ({ kind: 'text', tag: 'a', name: 'Preços', x: 10, y: 10, w: 100, h: 20, p: { text: 'Preços', href } });
  await comEstudio({ respostas: [[200, cap('https://site.teste/', [el('/precos')])], [200, cap('https://site.teste/precos', [el('/')])]] }, async ({ page }) => {
    await importar(page, 'https://site.teste/'); await page.waitForFunction(() => project.screens.some(s => s.origem?.url === 'https://site.teste/'));
    await abrirPorLink(page); await importar(page, 'https://site.teste/precos');
    await page.waitForFunction(() => project.screens.some(s => s.origem?.url === 'https://site.teste/precos'));
    const r = await page.evaluate(() => { const a = project.screens.find(s => s.origem?.url === 'https://site.teste/'), b = project.screens.find(s => s.origem?.url === 'https://site.teste/precos');
      return { ab: a.els[0].p.link === b.id, ba: b.els[0].p.link === a.id }; });
    assert.deepEqual(r, { ab: true, ba: true });
  });
});
