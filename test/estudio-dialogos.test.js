// Issue #25: nenhum texto dos diálogos de importar e exportar sai da caixa ou fica cortado, no celular e no computador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio, nadaForaDaCaixa } from './helpers/estudio.js';

const LONGO = 'https://cdn.exemplo.com/' + 'a'.repeat(220) + '.css';
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
const TAMANHOS = [[390, 800], [1600, 1000]];
const OK = { fora: [], rolaPagina: false, cabe: true };

function emCadaTamanho(nome, fn){
  for (const [largura, altura] of TAMANHOS) test(`${nome} (${largura} px)`, async () => {
    const { browser, page, erros } = await abrirEstudio({ largura, altura });
    try { await fn(page, largura); assert.deepEqual(erros, []); } finally { await browser.close(); }
  });
}
// Repositório falso só com a árvore: listar as páginas não baixa nenhum arquivo
async function repoComCaminhos(page, caminhos){
  await page.route(/api\.github\.com/, route => {
    const u = new URL(route.request().url());
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    const json = corpo => route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(corpo) });
    if (u.pathname === '/repos/dono/site') return json({ default_branch: 'main' });
    if (u.pathname === '/repos/dono/site/git/trees/main') return json({ tree: caminhos.map(path => ({ path, type: 'blob', size: 2048 })), truncated: false });
    return route.fulfill({ status: 404, headers: CORS, body: '{}' });
  });
}

emCadaTamanho('GitHub: status com URL e erro sem espaço fica dentro da caixa', async page => {
  await page.evaluate(t => { showGithub(); ghSt(esc(t)); }, `${LONGO} (CSS: não encontrado); ${LONGO}`);
  assert.deepEqual(await nadaForaDaCaixa(page, '#mbox'), OK);
});

emCadaTamanho('GitHub: caminhos longos e parecidos aparecem inteiros na lista, com o caminho no title', async page => {
  const base = 'site/' + 'pasta-muito-comprida/'.repeat(5);
  const caminhos = [base + 'pagina-de-produto-a.html', base + 'pagina-de-produto-b.html'];
  await repoComCaminhos(page, caminhos);
  await page.evaluate(() => showGithub());
  await page.fill('#ghRepo', 'dono/site'); await page.click('[data-act=ghlist]');
  await page.waitForSelector('.ghrow');
  const linhas = await page.$$eval('.ghrow span', s => s.map(n => ({ texto: n.textContent, title: n.title, inteiro: n.scrollWidth <= n.clientWidth + 1 })));
  assert.deepEqual(linhas, caminhos.map(c => ({ texto: c, title: c, inteiro: true })));
  assert.deepEqual(await nadaForaDaCaixa(page, '#mbox'), OK);
});

emCadaTamanho('GitHub: muitos avisos longos rolam dentro da lista, sem nada cortado na largura', async (page, largura) => {
  await page.evaluate(t => { showGithub(); ghSt('<b>2 tela(s) importada(s).</b><ul class="avisos">' + Array.from({ length: 12 }, (_, i) => `<li>⚠ pagina-${i}.html: ${esc(t)}</li>`).join('') + '</ul>'); }, LONGO);
  // quem rola é a lista (40vh). No computador a caixa fica do tamanho do conteúdo; no celular o diálogo já é mais alto
  // que a tela antes da lista, então a caixa também rola (e nada fica cortado, como confere nadaForaDaCaixa)
  const r = await page.evaluate(() => { const ul = document.querySelector('#ghStatus ul.avisos'), m = document.querySelector('#mbox');
    return { rolaLista: ul.scrollHeight > ul.clientHeight, caixaRola: m.scrollHeight > m.clientHeight + 1 }; });
  assert.equal(r.rolaLista, true);
  if (largura > 860) assert.equal(r.caixaRola, false);
  assert.deepEqual(await nadaForaDaCaixa(page, '#mbox'), OK);
});

emCadaTamanho('GitHub: texto comprido fora de lista faz a caixa rolar e caber na janela', async page => {
  await page.evaluate(() => { showGithub(); ghSt(Array.from({ length: 40 }, (_, i) => `Linha ${i} de um aviso comum.`).join('<br>')); });
  const r = await page.evaluate(() => { const m = document.querySelector('#mbox'); return { rola: m.scrollHeight > m.clientHeight, overflow: getComputedStyle(m).overflowY }; });
  assert.equal(r.rola, true); assert.match(r.overflow, /auto|scroll/);
  assert.deepEqual(await nadaForaDaCaixa(page, '#mbox'), OK);
});

emCadaTamanho('Por link: mensagem com link longo fica dentro da caixa', async page => {
  await page.evaluate(t => { showCapture(); linkSt(t); }, LONGO);
  assert.deepEqual(await nadaForaDaCaixa(page, '#mbox'), OK);
});

emCadaTamanho('Importar, Exportar e Atalhos cabem na caixa', async page => {
  for (const abrir of ['showImportar', 'showExport', 'showHelp', 'showCapture', 'showNavegar', 'showGithub']) {
    await page.evaluate(f => window[f](), abrir);
    assert.deepEqual(await nadaForaDaCaixa(page, '#mbox'), OK, abrir);
  }
});

emCadaTamanho('Exportar: três opções com o arquivo de cada uma, e o código recolhido até alguém abrir', async page => {
  await page.click('[data-act=export]');
  assert.deepEqual(await page.$$eval('#mbox .escolha', b => b.map(x => [x.dataset.act, x.querySelector('b').textContent, x.querySelector('small').textContent])), [
    ['dlhtml', 'Publicar o site', 'Baixar index.html'], ['savejson', 'Continuar depois', 'Baixar projeto (.json)'], ['dlpng', 'Imprimir ou postar', 'Baixar PNG (tamanho real)']]);
  assert.equal(await page.locator('#code').isVisible(), false);
  await page.click('#mbox summary');
  assert.equal(await page.locator('#code').isVisible(), true);
  assert.equal(await page.locator('[data-act=copycode]').isVisible(), true);
  assert.deepEqual(await nadaForaDaCaixa(page, '#mbox'), OK);
});

emCadaTamanho('Imagens que faltam: nomes e caminhos longos ficam dentro da caixa', async page => {
  await page.evaluate(() => {
    const S = scr(); for (let i = 0; i < 3; i++) { addAt('c:img', 100, 100 + i * 60); byId(sel[0]).p.src = `imagens/${'subpasta-longa/'.repeat(6)}foto-${'x'.repeat(80)}-${i}.png`; }
    commit(); render(); return avisoImagens();
  });
  await page.waitForSelector('#mbox ul.faltam');
  assert.deepEqual(await nadaForaDaCaixa(page, '#mbox'), OK);
});

emCadaTamanho('GitHub: depois da busca, os passos 2 e 3 explicam marcar e escolher como trazer', async page => {
  await repoComCaminhos(page, ['index.html', 'sobre.html']);
  await page.evaluate(() => showGithub());
  await page.fill('#ghRepo', 'dono/site'); await page.click('[data-act=ghlist]'); await page.waitForSelector('.ghrow');
  assert.deepEqual(await page.$$eval('#mbox .passos h3', h => h.map(x => x.textContent)), ['Escolha o repositório', 'Marque as páginas que você quer', 'Escolha como trazer']);
  assert.match(await page.textContent('[data-act=ghimport]'), /Cada página marcada vira uma tela/);
  assert.deepEqual(await nadaForaDaCaixa(page, '#mbox'), OK);
});

emCadaTamanho('toast com URL sem espaço fica dentro da janela', async page => {
  await page.evaluate(t => toast(t), LONGO);
  const r = await page.evaluate(() => { const t = document.querySelector('#toast'), b = t.getBoundingClientRect();
    return { dentro: b.left >= 0 && b.right <= innerWidth, inteiro: t.scrollWidth <= t.clientWidth + 1, pagina: document.documentElement.scrollWidth <= innerWidth }; });
  assert.deepEqual(r, { dentro: true, inteiro: true, pagina: true });
});

emCadaTamanho('o leitor de tela anuncia cada janela pelo título dela', async page => {
  for (const [abrir, titulo] of [['showGithub', /Importar do GitHub/], ['showCapture', /Importar por link/], ['showNavegar', /Navegar e capturar/], ['showImportar', /^Importar$/], ['showExport', /^Exportar$/]]) {
    await page.evaluate(f => window[f](), abrir);
    await page.waitForFunction(t => new RegExp(t).test(document.querySelector('#mbox').getAttribute('aria-label')), titulo.source, { timeout: 3000 });
  }
});

emCadaTamanho('cópia revisada: Por link mais direto, e imagens que faltam sem citar o botão GitHub, que saiu', async page => {
  await page.evaluate(() => showCapture());
  const link = await page.textContent('#mbox');
  assert.match(link, /\(o resto do Studio roda só no seu aparelho\)/);
  await page.evaluate(() => { document.querySelector('#modal').classList.remove('on'); addAt('c:img', 100, 100); byId(sel[0]).p.src = 'imagens/foto.png'; commit(); render(); return avisoImagens(); });
  await page.waitForSelector('#mbox ul.faltam');
  assert.doesNotMatch(await page.innerHTML('#mbox'), /botão <b>GitHub<\/b>/);
  assert.match(await page.textContent('#mbox'), /Importar → Do GitHub/);
});

emCadaTamanho('os campos do GitHub mostram o placeholder inteiro', async page => {
  await page.evaluate(() => { showGithub(); document.querySelector('#ghMais').open = true; });
  const cortados = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d');
    return ['#ghRepo', '#ghRef', '#ghTok'].map(s => document.querySelector(s)).filter(i => {
      const cs = getComputedStyle(i); ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      return ctx.measureText(i.placeholder).width > i.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    }).map(i => '#' + i.id);
  });
  assert.deepEqual(cortados, []);
});
