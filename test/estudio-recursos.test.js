import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio, retanguloDe, doProjeto, adicionar, selecionados } from './helpers/estudio.js';
import { compararCanvasComExport } from './helpers/fidelidade.js';

const caso = (nome, fn, opcoes) => test(nome, async () => {
  const ctx = await abrirEstudio(opcoes);
  try { await fn(ctx); assert.deepEqual(ctx.erros, []); } finally { await ctx.browser.close(); }
});
const dois = async page => {
  const a = await adicionar(page, 'c:btn'); await page.evaluate(id => { byId(id).x = 20; byId(id).y = 20; commit(); render(); }, a);
  const b = await adicionar(page, 'c:h1'); await page.evaluate(id => { byId(id).x = 20; byId(id).y = 200; commit(); render(); }, b);
  return [a, b];
};

/* ---------- agrupar ---------- */
caso('agrupar: clicar em um membro seleciona o grupo, mover leva todos, desagrupar solta', async ({ page }) => {
  const [a, b] = await dois(page);
  await page.evaluate(([a, b]) => { sel = [a, b]; afterSel(); }, [a, b]);
  await page.keyboard.press('Control+g');
  const g = await page.evaluate(([a, b]) => [byId(a).group, byId(b).group], [a, b]);
  assert.ok(g[0] && g[0] === g[1], 'mesmo grupo');
  await page.evaluate(() => { sel = []; afterSel(); });
  const r = await retanguloDe(page, a);
  await page.mouse.click(r.cx, r.cy);
  assert.deepEqual((await selecionados(page)).sort(), [a, b].sort(), 'clique em um membro seleciona o grupo todo');
  await page.mouse.move(r.cx, r.cy); await page.mouse.down(); await page.mouse.move(r.cx + 60, r.cy + 30, { steps: 5 }); await page.mouse.up();
  const pos = await page.evaluate(([a, b]) => [byId(a).x, byId(a).y, byId(b).x, byId(b).y], [a, b]);
  assert.ok(pos[0] > 20 && pos[2] > 20 && pos[1] > 20 && pos[3] > 200, `moveu os dois: ${pos}`);
  assert.equal(pos[0] - 20, pos[2] - 20);
  await page.keyboard.press('Control+Shift+g');
  assert.deepEqual(await page.evaluate(([a, b]) => [byId(a).group, byId(b).group], [a, b]), [undefined, undefined]);
  assert.doesNotMatch(await page.evaluate(() => exportHTML()), /group/, 'grupo não vaza para o HTML');
});
caso('agrupar: duplicar um grupo cria outro grupo; botões no inspetor; desfazer', async ({ page }) => {
  const [a, b] = await dois(page);
  await page.evaluate(([a, b]) => { sel = [a, b]; afterSel(); }, [a, b]);
  await page.click('#right [data-act="group"]');
  const g1 = await page.evaluate(id => byId(id).group, a);
  assert.ok(g1);
  await page.click('#right [data-act="ungroup"]'); assert.equal(await page.evaluate(id => byId(id).group, a), undefined);
  await page.keyboard.press('Control+z'); assert.equal(await page.evaluate(id => byId(id).group, a), g1, 'desfazer volta o grupo');
  await page.evaluate(() => duplicate());
  const gs = await page.evaluate(() => [...new Set(scr().els.map(e => e.group))]);
  assert.equal(gs.length, 2, 'o grupo duplicado é outro grupo');
  assert.ok(gs.every(Boolean));
});

/* ---------- réguas e guias ---------- */
caso('réguas: ligar mostra as réguas; arrastar da régua cria uma guia que atrai elementos e não vai para o export', async ({ page }) => {
  assert.equal(await page.locator('#overlay .ruler').count(), 0);
  await page.check('#rulOn');
  assert.ok(await page.locator('#overlay .ruler').count() >= 2);
  const id = await adicionar(page, 'c:btn');
  const reg = await page.locator('#overlay .ruler.top').boundingBox();
  const alvo = await doProjeto(page, 0, 300);   // guia horizontal em y=300
  await page.mouse.move(reg.x + reg.width / 2, reg.y + reg.height / 2); await page.mouse.down();
  await page.mouse.move(reg.x + reg.width / 2, alvo.y, { steps: 6 }); await page.mouse.up();
  assert.deepEqual(await page.evaluate(() => scr().guides.map(g => [g.o, Math.round(g.pos)])), [['h', 300]]);
  assert.equal(await page.locator('#overlay .gline').count(), 1);
  // arrastar o elemento para perto da guia: gruda nela
  await page.evaluate(id => { byId(id).x = 40; byId(id).y = 100; commit(); render(); }, id);
  const r = await retanguloDe(page, id);
  const p = await doProjeto(page, 0, 296);
  await page.mouse.move(r.cx, r.cy); await page.mouse.down(); await page.mouse.move(r.cx, r.cy + (p.y - r.y), { steps: 6 }); await page.mouse.up();
  assert.equal(await page.evaluate(id => byId(id).y, id), 300, 'o topo grudou na guia');
  assert.doesNotMatch(await page.evaluate(() => exportHTML()), /gline|guides/);
  await page.reload();   // recarregar mantém as guias
  assert.equal(await page.evaluate(() => scr().guides.length), 1);
});
caso('réguas: unidade em cm e pol, salva no projeto e fora do HTML', async ({ page }) => {
  await page.check('#rulOn');
  const rotulos = () => page.$$eval('#overlay .ruler.top i', is => is.map(i => [i.textContent, parseFloat(i.style.left)]));
  assert.deepEqual((await rotulos()).slice(0, 3), [['0', 0], ['100', 100], ['200', 200]]);   // px continua igual
  await page.selectOption('#rulUnit', 'cm');
  let r = await rotulos();
  assert.deepEqual(r.slice(0, 3).map(x => x[0]), ['0', '1', '2']);
  assert.ok(Math.abs(r[1][1] - 37.795) < 0.01 && Math.abs(r[2][1] - 75.59) < 0.01, JSON.stringify(r.slice(0, 3)));
  const sub = () => page.$eval('#overlay .ruler.top', el => el.style.backgroundImage);
  await page.evaluate(() => setZoom(2));
  assert.match(await sub(), /transparent 0(px)? 3\.77\d*px/, 'em cm, os risquinhos marcam milímetros');
  await page.evaluate(() => setZoom(0.5));
  assert.match(await sub(), /transparent 0(px)? 18\.89\d*px/, 'com pouco zoom, marcam meio centímetro');
  await page.evaluate(() => setZoom(0.2));
  assert.equal(await page.$eval('#overlay .ruler.top', el => getComputedStyle(el).backgroundImage), 'none', 'com zoom muito baixo, só os números');
  await page.selectOption('#rulUnit', 'pol');
  r = await rotulos(); assert.deepEqual(r[1], ['1', 96]);
  await page.evaluate(() => setZoom(1)); assert.match(await sub(), /transparent 0(px)? 12px/, 'em pol, oitavos');
  assert.equal(await page.evaluate(() => project.rulerUnit), 'pol');
  assert.doesNotMatch(await page.evaluate(() => exportHTML()), /rulerUnit/);
  await page.reload(); await page.waitForSelector('body[data-pronto]');
  assert.equal(await page.inputValue('#rulUnit'), 'pol');                  // volta salva
});
caso('réguas: o seletor de unidade não estica na barra de baixo', async ({ page }) => {
  const { w, opcao } = await page.$eval('#rulUnit', s => ({ w: s.getBoundingClientRect().width, opcao: s.scrollWidth }));
  assert.ok(w < 110, `seletor com ${w}px de largura`);
  assert.ok(w >= opcao - 1, 'o texto da opção cabe');
});

caso('réguas: guia arrastada de volta para a régua é removida', async ({ page }) => {
  await page.check('#rulOn');
  await page.evaluate(() => { scr().guides = [{ o: 'v', pos: 100 }]; commit(); render(); });
  const g = await page.locator('#overlay .gline').boundingBox();
  const reg = await page.locator('#overlay .ruler.left').boundingBox();
  await page.mouse.move(g.x + g.width / 2, g.y + 60); await page.mouse.down();
  await page.mouse.move(reg.x + reg.width / 2, g.y + 60, { steps: 6 }); await page.mouse.up();
  assert.equal(await page.evaluate(() => scr().guides.length), 0);
});

/* ---------- gradientes ---------- */
caso('gradiente de malha: 4 cores nos cantos, no canvas e no export', async ({ page }) => {
  const id = await adicionar(page, 'c:card');
  await page.selectOption('#right [data-k="p.fill.type"]', 'mesh');
  for (const k of ['p.fill.c1', 'p.fill.c2', 'p.fill.c3', 'p.fill.c4']) assert.equal(await page.locator(`#right [data-k="${k}"]`).count(), 1, k);
  const css = await page.evaluate(id => fillCSS(byId(id).p.fill), id);
  assert.equal((css.match(/radial-gradient/g) || []).length, 4);
  await page.evaluate(id => { const f = byId(id).p.fill; Object.assign(f, { c1: '#ff0000', c2: '#00ff00', c3: '#0000ff', c4: '#ffff00' }); commit(); render(); }, id);
  assert.match(await page.evaluate(() => exportHTML()), /radial-gradient\(at 0% 0%/);
});
caso('gradiente com várias paradas: adicionar, editar posição e remover', async ({ page }) => {
  const id = await adicionar(page, 'c:card');
  await page.selectOption('#right [data-k="p.fill.type"]', 'linear');
  await page.click('#right [data-act="addstop"]');
  assert.equal(await page.evaluate(id => byId(id).p.fill.stops.length, id), 3, 'cor 1, nova, cor 2');
  assert.equal(await page.locator('#right [data-k^="p.fill.stops."]').count(), 6);
  await page.evaluate(id => { const f = byId(id).p.fill; f.stops[1] = { c: '#00ff00', pos: 30 }; commit(); render(); }, id);
  assert.match(await page.evaluate(id => fillCSS(byId(id).p.fill), id), /#00ff00 30%/);
  await page.click('#right [data-act="delstop"][data-i="1"]');
  assert.equal(await page.evaluate(id => byId(id).p.fill.stops.length, id), 2);
});

/* ---------- animações ---------- */
caso('animação: só no HTML exportado (o canvas fica parado para editar)', async ({ page, browser }) => {
  await adicionar(page, 'c:btn');
  await page.selectOption('#right [data-k="p.anim.type"]', 'slide-up');
  await page.fill('#right [data-k="p.anim.dur"]', '1.2'); await page.press('#right [data-k="p.anim.dur"]', 'Tab');
  const html = await page.evaluate(() => exportHTML());
  assert.match(html, /@keyframes anim-slide-up/);
  assert.match(html, /animation: anim-slide-up 1.2s/);
  assert.doesNotMatch(await page.evaluate(() => elsBox.innerHTML), /animation/);
  const p2 = await browser.newPage(); await p2.setContent(html);
  assert.equal(await p2.evaluate(() => getComputedStyle(document.querySelector('button')).animationName), 'anim-slide-up');
  await p2.close();
  await page.selectOption('#right [data-k="p.anim.type"]', 'none');
  assert.doesNotMatch(await page.evaluate(() => exportHTML()), /@keyframes/);
});
caso('animação: todos os tipos geram keyframes válidos', async ({ page, browser }) => {
  const tipos = await page.evaluate(() => Object.keys(ANIMS));
  assert.ok(tipos.length >= 8);
  await adicionar(page, 'c:btn');
  const html = await page.evaluate(tipos => { const el = byId(sel[0]); const out = {}; for (const t of tipos) { el.p.anim = { type: t, dur: 1, delay: 0, loop: false }; out[t] = exportHTML(); } return out; }, tipos);
  const p2 = await browser.newPage();
  for (const [t, h] of Object.entries(html)) { await p2.setContent(h); assert.equal(await p2.evaluate(() => getComputedStyle(document.querySelector('button')).animationName), 'anim-' + t, t); }
  await p2.close();
});

/* ---------- filtros e mistura ---------- */
caso('filtros e modo de mistura aparecem no canvas e no export, idênticos', async ({ page }) => {
  const id = await adicionar(page, 'shape:rounded');
  await page.evaluate(id => { const p = byId(id).p; Object.assign(p, { blur: 2, brightness: 120, contrast: 110, saturate: 140, hue: 30, grayscale: 20, blend: 'multiply' }); commit(); render(); }, id);
  const css = await page.evaluate(id => elDecl(byId(id)).join(';'), id);
  assert.match(css, /filter: blur\(2px\) brightness\(1.2\) contrast\(1.1\) saturate\(1.4\) hue-rotate\(30deg\) grayscale\(0.2\)/);
  assert.match(css, /mix-blend-mode: multiply/);
  const r = await compararCanvasComExport(page, await page.evaluate(() => scr().id));
  assert.ok(r.pct < 0.2, `${r.pct}%`);
});
caso('malha: fidelidade canvas x export', async ({ page }) => {
  const id = await adicionar(page, 'c:card');
  await page.evaluate(id => { Object.assign(byId(id).p.fill, { type: 'mesh', c1: '#5c0f2e', c2: '#ff4f9a', c3: '#0e0b0c', c4: '#ffe3ef' }); commit(); render(); }, id);
  const r = await compararCanvasComExport(page, await page.evaluate(() => scr().id));
  assert.ok(r.pct < 0.2, `${r.pct}%`);
});
