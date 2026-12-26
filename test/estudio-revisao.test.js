import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { abrirEstudio } from './helpers/estudio.js';
import { compararCanvasComExport } from './helpers/fidelidade.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Página com os casos que antes sumiam ou chegavam diferentes na importação
const PAGINA = `<!doctype html><html><head><style>
  body{margin:0;font:16px sans-serif}
  .bgs{width:100px;height:50px;background:url('data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><rect width="4" height="4"/></svg>') 0 0 / 10px 10px no-repeat, linear-gradient(red, blue) 5px 5px / 50% 50% repeat-x}
  @font-face{font-family:"Minha Fonte";src:url(data:font/woff2;base64,AAAA) format("woff2")}
</style></head><body>
  <div>Texto solto<div style="height:20px">bloco</div></div>
  <div style="visibility:hidden"><p style="visibility:visible">Visível dentro de oculto</p><p>Oculto mesmo</p></div>
  <svg style="position:absolute;width:0;height:0"><symbol id="ic" viewBox="0 0 10 10"><rect width="10" height="10"/></symbol></svg>
  <svg width="20" height="20"><use href="#ic"/></svg>
  <svg width="20" height="20"><text x="0" y="10">a&nbsp;b</text></svg>
  <div class="bgs"></div>
  <h1 style="display:inline-block;background:linear-gradient(red,blue);-webkit-background-clip:text;background-clip:text;color:transparent">Degradê</h1>
  <div style="opacity:.5"><p>Meio</p></div>
</body></html>`;

test('captura: texto solto, visibility, sprites de svg, camadas de fundo, texto em degradê, opacidade e fontes', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(PAGINA);
    await page.addScriptTag({ path: path.join(raiz, 'editor-telas/captura.js') });
    const d = JSON.parse(await page.evaluate(() => capturaPagina({ baixar: false })));
    const textos = d.screen.els.filter(e => e.kind === 'text');
    const t = s => textos.find(e => e.p.text === s);
    assert.ok(t('Texto solto'), 'texto ao lado de um filho em bloco');
    assert.ok(t('Visível dentro de oculto'), 'filho visível de um pai com visibility: hidden');
    assert.ok(!t('Oculto mesmo'));
    const svgs = d.screen.els.filter(e => e.kind === 'svg');
    assert.ok(svgs.some(e => e.p.svg.includes('<symbol id="ic"')), 'o símbolo do sprite vem junto do <use>');
    const bg = d.screen.els.find(e => e.p.fill?.type === 'raw' && e.p.fill.css.includes('linear-gradient'));
    assert.match(bg.p.fill.css, /10px 10px/); assert.match(bg.p.fill.css, /50% 50%/);
    assert.equal(t('Degradê').p.bgClip, 'text');
    assert.match(t('Degradê').p.fill.css, /linear-gradient/);
    assert.equal(t('Meio').p.opacity, 0.5, 'opacidade do pai vale para o filho');
    assert.ok(d.fontFaces.some(f => f.includes('Minha Fonte')));
  } finally { await browser.close(); }
});

test('captura: linha com tamanhos diferentes ou ícone vira pedaços; texto só de leitor de tela fica de fora', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(`<body style="margin:0;font:16px sans-serif">
      <div id="a"><span style="font-size:32px">3</span> sessões</div>
      <div id="b"><svg width="12" height="12"><rect width="12" height="12"/></svg>Cota do Claude</div>
      <p id="c" style="width:120px">Um parágrafo com <b>negrito</b> no meio que quebra em várias linhas</p>
      <label style="position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)">Só leitor</label></body>`);
    await page.addScriptTag({ path: path.join(raiz, 'editor-telas/captura.js') });
    const d = JSON.parse(await page.evaluate(() => capturaPagina({ baixar: false })));
    const t = s => d.screen.els.find(e => e.kind === 'text' && e.p.text === s);
    assert.equal(t('3')?.p.size, 32); assert.equal(t('sessões')?.p.size, 16);
    assert.ok(t('sessões').x > t('3').x + 15, 'o texto começa depois do número');
    const ic = d.screen.els.find(e => e.kind === 'svg');
    assert.ok(t('Cota do Claude').x >= ic.x + ic.w - 1, 'o texto começa depois do ícone');
    assert.ok(d.screen.els.some(e => e.kind === 'text' && /^Um parágrafo com negrito no meio/.test(e.p.text)), 'parágrafo de várias linhas continua inteiro');
    assert.ok(!d.screen.els.some(e => e.p?.text === 'Só leitor'));
    assert.match(d.screen.els.find(e => /^Um parágrafo/.test(e.p?.text || '')).p.html, /<b>negrito<\/b>/, 'o negrito do meio vira texto com formatação em partes');
  } finally { await browser.close(); }
});

test('captura: texto cortado pela caixa, placeholder apagado e recuo de cima da caixa de texto', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent(`<body style="margin:0;font:16px sans-serif;color:#fff;background:#000">
      <div style="height:40px;overflow:hidden"><pre id="cod" style="margin:0">linha 1\nlinha 2\nlinha 3\nlinha 4</pre></div>
      <textarea placeholder="Peça algo" style="padding:14px 10px;color:#fff;background:#222;width:300px;height:60px"></textarea></body>`);
    await page.addScriptTag({ path: path.join(raiz, 'editor-telas/captura.js') });
    const d = JSON.parse(await page.evaluate(() => capturaPagina({ baixar: false })));
    const cod = d.screen.els.find(e => /^linha 1/.test(e.p?.text || ''));
    assert.ok(cod.p.clip && cod.h <= 41, `o bloco fica cortado na altura da caixa (${cod.h})`);
    const ta = d.screen.els.find(e => e.kind === 'input');
    assert.equal(ta.p.padT, 14);
    assert.notEqual(ta.p.color, '#ffffff', 'o placeholder fica mais apagado que o texto');
  } finally { await browser.close(); }
});

test('importar captura no estúdio: SVG com &nbsp;, fundo com SVG embutido, @font-face e texto em degradê', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await estavel(page);
    await page.goto('about:blank');   // a captura roda fora do Studio (a CSP dele não deixa injetar script inline)
    await page.setContent(PAGINA);
    await page.addScriptTag({ path: path.join(raiz, 'editor-telas/captura.js') });
    const json = await page.evaluate(() => capturaPagina({ baixar: false }));
    await page.goto(new URL('../editor-telas/index.html', import.meta.url).href);
    const r = await page.evaluate(json => {
      importCapture(JSON.parse(json));
      const S = scr(), svgs = S.els.filter(e => e.kind === 'svg');
      const bg = S.els.find(e => e.p.fill?.type === 'raw' && e.p.fill.css.includes('data:image/svg'));
      const grad = S.els.find(e => e.p.text === 'Degradê'), no = elsBox.querySelector(`[data-id="${grad.id}"]`);
      return { svgs: svgs.length, vazios: svgs.filter(e => !e.p.svg).length, bg: bg.p.fill.css, clip: getComputedStyle(no).backgroundClip,
        faces: document.getElementById('fontFaces').textContent, exporta: exportHTML().includes('Minha Fonte') };
    }, json);
    assert.equal(r.vazios, 0, 'nenhum SVG some na limpeza');
    assert.ok(r.svgs >= 2);
    assert.match(r.bg, /%3Csvg/, '< e > viram %3C/%3E em vez de sumir');
    assert.equal(r.clip, 'text');
    assert.match(r.faces, /Minha Fonte/);
    assert.ok(r.exporta, '@font-face vai para o HTML exportado');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('abrir .json antigo/incompleto: completa o que falta, troca ids repetidos e desenha todos os elementos', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await estavel(page);
    const projeto = { name: 'Velho', screens: [{ id: 's1', name: 'T', w: 400, h: 300, els: [
      { id: 'a', kind: 'box', x: 10, y: 10, w: 50, h: 50, p: { fill: { type: 'solid', c1: '#ff0000' } } },
      { id: 'a', kind: 'text', x: 10, y: 80, w: 100, h: 20, p: { text: 'Oi' } },
      { id: 'c', kind: 'shape', x: 100, y: 10, w: 50, h: 50 },
    ] }] };
    await page.setInputFiles('#fileOpen', { name: 'velho.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(projeto)) });
    await page.waitForFunction(() => project.name === 'Velho');
    const r = await page.evaluate(() => ({ n: elsBox.querySelectorAll('.el').length, ids: new Set(scr().els.map(e => e.id)).size }));
    assert.deepEqual(r, { n: 3, ids: 3 });
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

// posição na janela de um ponto da tela (coordenadas do projeto)
// espera o "caber na janela" do início (roda num requestAnimationFrame) para o zoom não mudar no meio do teste
const estavel = page => page.evaluate(() => new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok))));
const naJanela = (page, x, y) => page.evaluate(([x, y]) => { const r = stage.getBoundingClientRect(); return { x: r.left + x * zoom, y: r.top + y * zoom }; }, [x, y]);

test('clicar na área apagada pelo recorte seleciona o que aparece por baixo', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await estavel(page);
    const [baixo, cima] = await page.evaluate(() => {
      const S = scr(), mk = c => { addAt('shape:rect', 150, 150); const e = byId(sel[0]); Object.assign(e, { x: 100, y: 100, w: 100, h: 100 }); e.p.fill = solid(c); return e.id; };
      const a = mk('#0000ff'), b = mk('#ff0000'); sel = [b]; applyRegion({ x: 125, y: 125, w: 50, h: 50 }, 'r'); sel = []; render(); setZoom(1); return [a, b];
    });
    let p = await naJanela(page, 150, 150); await page.mouse.click(p.x, p.y);
    assert.deepEqual(await page.evaluate(() => sel), [baixo], 'no buraco, pega o de baixo');
    p = await naJanela(page, 110, 110); await page.mouse.click(p.x, p.y);
    assert.deepEqual(await page.evaluate(() => sel), [cima], 'fora do buraco, continua o de cima');
    await page.keyboard.down('Alt'); await page.mouse.click(p.x, p.y); await page.keyboard.up('Alt');
    assert.deepEqual(await page.evaluate(() => sel), [baixo], 'Alt+clique pega o de baixo');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('redimensionar elemento girado segue os eixos dele e mantém o lado oposto parado', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await estavel(page);
    // meio do lado esquerdo do elemento (ponto (0, h/2) no espaço dele), na tela
    const ancora = () => page.evaluate(() => { const e = selEls()[0], m = elParaTela(e); return { x: m[2] * e.h / 2 + m[4], y: m[3] * e.h / 2 + m[5] }; });
    await page.evaluate(() => { addAt('shape:rect', 200, 200); const e = byId(sel[0]); Object.assign(e, { x: 150, y: 175, w: 100, h: 50 }); e.p.rot = 90; setZoom(1); render(); });
    const a0 = await ancora();
    const h = await page.locator('#overlay .hd[data-dir=e]').boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + 20, { steps: 3 });
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2 + 40, { steps: 3 }); await page.mouse.up();
    const r = await page.evaluate(() => { const e = selEls()[0]; return { w: e.w, h: e.h }; });
    assert.deepEqual(r, { w: 140, h: 50 }, 'girado 90°: arrastar a alça "direita" para baixo aumenta a largura');
    const a1 = await ancora();
    assert.ok(Math.abs(a1.x - a0.x) <= 1 && Math.abs(a1.y - a0.y) <= 1, `lado oposto parado: ${JSON.stringify([a0, a1])}`);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('clique sem arrastar num item de uma seleção múltipla deixa só ele selecionado', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await estavel(page);
    const [a] = await page.evaluate(() => {
      const ids = [[60, 60], [300, 60]].map(([x, y]) => { addAt('shape:rect', x, y); const e = byId(sel[0]); Object.assign(e, { x: x - 40, y: y - 40, w: 80, h: 80 }); return e.id; });
      sel = ids; setZoom(1); afterSel(); return ids;
    });
    const p = await naJanela(page, 60, 60); await page.mouse.click(p.x, p.y);
    assert.deepEqual(await page.evaluate(() => sel), [a]);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('nome de tela muito comprido não esconde Duplicar e Excluir; botão do topo diz "Importar"', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await estavel(page);
    await page.evaluate(() => { scr().name = 'repositorio-com-nome-enorme · ' + 'pasta/'.repeat(30) + 'pagina-com-nome-bem-comprido.html'; render(); });
    await page.click('#tabs [data-tab=screens]');
    const r = await page.evaluate(() => {
      const pane = $('#pane-screens').getBoundingClientRect();
      return [...document.querySelectorAll('#pane-screens .scr.on button')].map(b => { const q = b.getBoundingClientRect(); return q.width > 0 && q.right <= pane.right && q.left >= pane.left; });
    });
    assert.deepEqual(r, [true, true]);
    assert.equal((await page.textContent('#top [data-act=open]')).trim(), 'Importar');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('texturas (poá, listras, grade, xadrez, zigue-zague): aparecem no canvas, iguais no export, e os controles mudam o desenho', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await estavel(page);
    const pats = await page.evaluate(() => Object.keys(TEXTURAS));
    const id = await page.evaluate(() => scr().id);
    await page.evaluate(pats => pats.forEach((pat, i) => {   // uma caixa de cada textura
      addAt('c:box', 0, 0); const e = byId(sel[0]); Object.assign(e, { x: 20 + (i % 3) * 120, y: 20 + Math.floor(i / 3) * 120, w: 100, h: 100 });
      e.p.fill = { type: 'pattern', pat, c1: '#ffffff', c2: '#741b2f', size: 20 };
    }) || render(), pats);
    const fundos = await page.evaluate(() => [...elsBox.querySelectorAll('.el')].map(n => getComputedStyle(n).backgroundImage));
    assert.equal(fundos.length, pats.length);
    for (const f of fundos) assert.match(f, /gradient/, 'cada textura vira um fundo válido');
    const r = await compararCanvasComExport(page, id);
    assert.ok(r.pct < 1, `canvas x export: ${r.pct}% diferentes`);
    // Inspetor: escolher pela amostra e mudar tamanho/espessura altera o canvas
    await page.evaluate(() => { sel = [scr().els[0].id]; afterSel(); document.querySelectorAll('#right details').forEach(d => d.open = true); });
    const fundo = () => page.evaluate(() => elsBox.querySelector('.el').style.background);
    const antes = await fundo();
    await page.click('#right [data-pat$="|stripes"]');
    assert.equal(await page.evaluate(() => scr().els[0].p.fill.pat), 'stripes');
    const listras = await fundo(); assert.notEqual(listras, antes);
    for (const k of ['size', 'thick', 'angle']) {
      const v0 = await fundo();
      await page.fill(`#right [data-k="p.fill.${k}"]`, '33'); await page.dispatchEvent(`#right [data-k="p.fill.${k}"]`, 'change');
      assert.notEqual(await fundo(), v0, `campo ${k} muda o desenho`);
    }
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

// foto da tela (sem seleção) para comparar visual antes/depois
async function foto(page) {
  await page.evaluate(() => { sel = []; $('#midOn').checked = false; $('#toast').style.display = 'none'; setZoom(1); render(); });
  return (await page.locator('#stage').screenshot()).toString('base64');
}
const diferenca = (page, a, b) => page.evaluate(async ([a, b]) => {
  const load = s => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = 'data:image/png;base64,' + s; });
  const [ia, ib] = await Promise.all([load(a), load(b)]), w = ia.width, h = ia.height;
  const px = i => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.drawImage(i, 0, 0); return g.getImageData(0, 0, w, h).data; };
  const da = px(ia), db = px(ib); let n = 0;
  for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) > 60 || Math.abs(da[i + 1] - db[i + 1]) > 60 || Math.abs(da[i + 2] - db[i + 2]) > 60) n++;
  return n / (w * h) * 100;
}, [a, b]);

test('espelhar: um elemento vira no lugar; vários espelham em volta da seleção; canvas igual ao export', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await estavel(page);
    const [a, b] = await page.evaluate(() => [[20, 30], [200, 30]].map(([x, y]) => { addAt('shape:triangle', 0, 0); const e = byId(sel[0]); Object.assign(e, { x, y, w: 100, h: 80 }); e.p.fill = solid('#741b2f'); return e.id; }));
    await page.evaluate(id => { sel = [id]; afterSel(); }, a);
    await page.click('#right [data-act=fliph]');
    let r = await page.evaluate(id => { const e = byId(id); return { flip: e.p.flipX, x: e.x, t: elsBox.querySelector(`[data-id="${id}"]`).style.transform }; }, a);
    assert.deepEqual(r, { flip: true, x: 20, t: 'scale(-1, 1)' });
    await page.evaluate(ids => { sel = ids; byId(ids[1]).p.rot = 30; afterSel(); }, [a, b]);
    await page.keyboard.press('Shift+V');
    r = await page.evaluate(ids => ids.map(id => { const e = byId(id); return { fy: !!e.p.flipY, rot: e.p.rot || 0, x: e.x }; }), [a, b]);
    assert.deepEqual(r.map(o => o.fy), [true, true]);
    assert.equal(r[1].rot, -30, 'espelhar troca o sinal da rotação');
    await page.evaluate(ids => { sel = ids; byId(ids[1]).p.rot = 0; afterSel(); }, [a, b]);   // sem rotação, a caixa da seleção é exata
    await page.click('#right [data-act=fliph]');
    r = await page.evaluate(ids => ids.map(id => byId(id).x), [a, b]);
    assert.deepEqual(r, [200, 20], 'vários: trocam de lado dentro da seleção');
    const c = await compararCanvasComExport(page, await page.evaluate(() => scr().id));
    assert.ok(c.pct < 1, `canvas x export ${c.pct}%`);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('mesclar camadas: vira um elemento só, escala junto, exporta igual e "Separar" devolve as peças no lugar', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await estavel(page);
    const ids = await page.evaluate(() => {
      const mk = (k, x, y, w, h, c) => { addAt(k, 0, 0); const e = byId(sel[0]); Object.assign(e, { x, y, w, h }); e.p.fill = solid(c); return e.id; };
      return [mk('shape:ellipse', 40, 40, 120, 120, '#741b2f'), mk('shape:star', 100, 90, 120, 120, '#e8799a'), mk('c:h2', 40, 230, 200, 32, '#00000000')];
    });
    const antes = await foto(page);
    await page.evaluate(ids => { sel = ids; afterSel(); }, ids);
    await page.click('#right [data-act=merge]');
    let r = await page.evaluate(() => ({ n: scr().els.length, kind: scr().els[0].kind, sel: sel.length, partes: elsBox.querySelectorAll('.el > div > div').length }));
    assert.deepEqual(r, { n: 1, kind: 'merge', sel: 1, partes: 3 });
    assert.ok(await diferenca(page, antes, await foto(page)) < 0.5, 'mesclar não muda o visual');
    const id = await page.evaluate(() => scr().id);
    let c = await compararCanvasComExport(page, id); assert.ok(c.pct < 1, `export ${c.pct}%`);
    // girar, espelhar e escalar o mesclado; separar mantém o visual
    await page.evaluate(() => { const e = scr().els[0]; e.w = Math.round(e.w * 1.5); e.p.rot = 20; e.p.flipX = true; render(); });
    const mexido = await foto(page);
    c = await compararCanvasComExport(page, id); assert.ok(c.pct < 1, `export girado ${c.pct}%`);
    await page.evaluate(() => { sel = [scr().els[0].id]; afterSel(); });
    await page.click('#right [data-act=separar]');
    r = await page.evaluate(() => ({ n: scr().els.length, kinds: scr().els.map(e => e.kind) }));
    assert.deepEqual(r, { n: 3, kinds: ['shape', 'shape', 'text'] });
    const sep = await diferenca(page, mexido, await foto(page));
    assert.ok(sep < 1.5, `separar mantém o visual (${sep}% diferente)`);
    await page.keyboard.press('Control+z');
    assert.equal(await page.evaluate(() => scr().els[0].kind), 'merge', 'desfazer volta o mesclado');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('Minhas formas: salvar um elemento, ele aparece na aba Formas e um clique cria uma cópia', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await estavel(page);
    await page.evaluate(() => { addAt('shape:star', 100, 100); afterSel(); });
    page.once('dialog', d => d.accept('Minha estrela'));
    await page.click('#right [data-act=salvarforma]');
    await page.click('#tabs [data-tab=shape]');
    await page.click('#minhas .tile');
    const r = await page.evaluate(() => ({ minhas: project.minhas.map(m => m.name), n: scr().els.length, nome: byId(sel[0]).name }));
    assert.deepEqual(r, { minhas: ['Minha estrela'], n: 2, nome: 'Minha estrela' });
    page.once('dialog', d => d.accept());
    await page.click('#minhas [data-minhadel="0"]', { force: true });
    assert.equal(await page.evaluate(() => project.minhas.length), 0);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('aviso de salvamento automático aparece no topo e atualiza a cada alteração', async () => {
  const { browser, page, erros } = await abrirEstudio({ largura: 1366, altura: 768 });
  try {
    await page.evaluate(() => { $('#autosave').textContent = ''; addAt('shape:rect', 100, 100); });
    await page.waitForFunction(() => $('#autosave').textContent, null, { timeout: 3000 });   // grava um instante depois da alteração
    const t = await page.textContent('#autosave');
    assert.match(t, /Salvo às \d\d:\d\d/);
    assert.match(await page.getAttribute('#autosave', 'title'), /automaticamente/);
    assert.ok(await page.isVisible('#autosave'));
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});
