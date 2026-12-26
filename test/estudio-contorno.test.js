// Contorno do texto (letra vazada) e texto justificado: captura, canvas, HTML exportado e Inspetor.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirEstudio } from './helpers/estudio.js';

const CAPTURA_JS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../editor-telas/captura.js');

async function comEstudio(fn) {
  const ctx = await abrirEstudio();
  try { await fn(ctx); assert.deepEqual(ctx.erros, []); } finally { await ctx.browser.close(); }
}
// Estilo calculado do elemento selecionado no canvas.
const noCanvas = page => page.evaluate(() => {
  const cs = getComputedStyle(document.querySelector(`[data-id="${sel[0]}"]`));
  return { larg: cs.webkitTextStrokeWidth, cor: cs.webkitTextStrokeColor, miolo: cs.webkitTextFillColor, alinhar: cs.textAlign };
});
const mudar = (page, k, v) => page.evaluate(([k, v]) => {
  const c = document.querySelector(`#right [data-k="${k}"]`);
  if (c.type === 'checkbox') c.checked = v; else c.value = v;
  c.dispatchEvent(new Event(c.tagName === 'SELECT' || c.type === 'checkbox' || c.type === 'color' ? 'change' : 'input', { bubbles: true }));
  c.dispatchEvent(new Event('change', { bubbles: true }));
}, [k, v]);

test('contorno e letra vazada aparecem no canvas e saem iguais no HTML exportado', () => comEstudio(async ({ page }) => {
  await page.evaluate(() => { addAt('c:h1', 300, 200); Object.assign(byId(sel[0]).p, { strokeW: 2, strokeC: '#ff0000', vazado: true }); render(); });
  assert.deepEqual(await noCanvas(page), { larg: '2px', cor: 'rgb(255, 0, 0)', miolo: 'rgba(0, 0, 0, 0)', alinhar: 'left' });
  const html = await page.evaluate(() => exportHTML(cur));
  assert.match(html, /-webkit-text-stroke: 2px #ff0000/); assert.match(html, /-webkit-text-fill-color: transparent/);
}));

test('texto sem contorno (projeto antigo) não ganha nada novo', () => comEstudio(async ({ page }) => {
  await page.evaluate(() => { addAt('c:p', 300, 200); });
  assert.equal(await page.evaluate(() => byId(sel[0]).p.strokeW), undefined);
  assert.equal((await noCanvas(page)).larg, '0px');
  assert.doesNotMatch(await page.evaluate(() => exportHTML(cur)), /text-stroke|text-fill-color/);
}));

test('letra vazada vence o preenchimento em degradê: sobra só o contorno', () => comEstudio(async ({ page }) => {
  const fundo = () => page.evaluate(() => getComputedStyle(document.querySelector(`[data-id="${sel[0]}"]`)).backgroundImage);
  await page.evaluate(() => { addAt('c:h1', 300, 200); const p = byId(sel[0]).p; p.fill = Object.assign(p.fill, { type: 'linear', c1: '#ff0000', c2: '#0000ff', angle: 90 }); p.bgClip = 'text'; p.strokeW = 1; render(); });
  assert.match(await fundo(), /gradient/);
  await page.evaluate(() => { byId(sel[0]).p.vazado = true; render(); });
  assert.equal(await fundo(), 'none');
}));

test('Inspetor: contorno, cor do contorno, letra vazada e alinhar justificado mudam o elemento', () => comEstudio(async ({ page }) => {
  await page.evaluate(() => { addAt('c:p', 300, 200); });
  await mudar(page, 'p.strokeW', '1.5'); await mudar(page, 'p.strokeC', '#00ff00'); await mudar(page, 'p.vazado', true); await mudar(page, 'p.align', 'justify');
  const p = await page.evaluate(() => { const p = byId(sel[0]).p; return { strokeW: p.strokeW, strokeC: p.strokeC, vazado: p.vazado, align: p.align }; });
  assert.deepEqual(p, { strokeW: 1.5, strokeC: '#00ff00', vazado: true, align: 'justify' });
  assert.deepEqual(await noCanvas(page), { larg: '1.5px', cor: 'rgb(0, 255, 0)', miolo: 'rgba(0, 0, 0, 0)', alinhar: 'justify' });
  assert.match(await page.evaluate(() => exportHTML(cur)), /text-align: justify/);
}));

test('justificado estica as linhas até as duas bordas da caixa', () => comEstudio(async ({ page }) => {
  const larguraDaLinha = () => page.evaluate(() => {
    const no = document.querySelector(`[data-id="${sel[0]}"]`), r = document.createRange();
    r.selectNodeContents(document.createTreeWalker(no, NodeFilter.SHOW_TEXT).nextNode());   // um retângulo por linha de texto
    const linhas = [...r.getClientRects()]; return Math.round(linhas[0].width) / Math.round(no.getBoundingClientRect().width);
  });
  await page.evaluate(() => { addAt('c:p', 300, 200); const el = byId(sel[0]); el.w = 300; el.h = 200; el.p.pad = 0; el.p.text = 'um texto comprido o bastante para ocupar várias linhas dentro de uma caixa estreita no canvas do estúdio'; render(); });
  const antes = await larguraDaLinha();
  await page.evaluate(() => { byId(sel[0]).p.align = 'justify'; render(); });
  const depois = await larguraDaLinha();
  assert.ok(antes < .99, `sem justificar a primeira linha já ocupava tudo (${antes})`);
  assert.ok(depois > .99, `justificado, a primeira linha ocupa ${depois} da caixa`);
}));

test('a tranca da seção Texto vale para o contorno', () => comEstudio(async ({ page }) => {
  const r = await page.evaluate(() => ({ secoes: ['strokeW', 'strokeC', 'vazado'].map(k => SEC_DA_PROP[k]) }));
  assert.deepEqual(r.secoes, ['texto', 'texto', 'texto']);
}));

// Roda a captura (a mesma do favorito, do GitHub e da linha de comando) numa página de teste.
async function capturar(browser, corpo) {
  const p = await (await browser.newContext()).newPage();
  await p.setViewportSize({ width: 800, height: 600 });
  await p.setContent(`<!doctype html><body style="margin:0;font:20px Arial">${corpo}</body>`);
  await p.addScriptTag({ path: CAPTURA_JS });
  const dados = JSON.parse(await p.evaluate(() => capturaPagina({ baixar: false })));
  await p.close();
  return dados;
}

test('captura: letra vazada vem com espessura, cor e miolo transparente; texto justificado vem justificado', () => comEstudio(async ({ page, browser }) => {
  const dados = await capturar(browser, `
    <h1 id="vazada" style="margin:0;font-size:80px;color:transparent;-webkit-text-stroke:2px #ff0000">ingamen</h1>
    <h2 id="meia" style="margin:0;font-size:60px;color:rgba(0,0,255,.5);-webkit-text-stroke:1px #00ff00">meia</h2>
    <p id="just" style="width:300px;text-align:justify">um parágrafo comprido o bastante para quebrar em várias linhas e mostrar o alinhamento justificado</p>
    <p id="comum">sem contorno</p>`);
  const el = t => dados.screen.els.find(e => e.kind === 'text' && e.p.text.startsWith(t));
  assert.equal(el('ingamen').p.strokeW, 2); assert.equal(el('ingamen').p.strokeC, '#ff0000'); assert.equal(el('ingamen').p.vazado, true);
  assert.equal(el('ingamen').p.color, '#ff0000', 'a cor do miolo vira a do contorno, para "desmarcar vazada" mostrar algo');
  assert.equal(el('meia').p.strokeW, 1); assert.equal(el('meia').p.strokeC, '#00ff00'); assert.equal(el('meia').p.vazado, undefined);
  assert.equal(el('meia').p.color, 'rgba(0, 0, 255, 0.5)');
  assert.equal(el('um parágrafo').p.align, 'justify');
  assert.equal(el('sem contorno').p.strokeW, undefined);

  await page.evaluate(d => importCapture(d), dados);
  const noStudio = await page.evaluate(() => { const e = scr().els.find(e => e.p.text === 'ingamen'); const cs = getComputedStyle(document.querySelector(`[data-id="${e.id}"]`)); return { larg: cs.webkitTextStrokeWidth, cor: cs.webkitTextStrokeColor, miolo: cs.webkitTextFillColor }; });
  assert.deepEqual(noStudio, { larg: '2px', cor: 'rgb(255, 0, 0)', miolo: 'rgba(0, 0, 0, 0)' });
}));

test('captura importada com cor de contorno suspeita perde o contorno em vez de injetar CSS', () => comEstudio(async ({ page, browser }) => {
  const dados = await capturar(browser, '<h1 style="margin:0;-webkit-text-stroke:2px #ff0000">oi</h1>');
  const alvo = dados.screen.els.find(e => e.p.text === 'oi');
  alvo.p.strokeC = 'red; background: url(https://exemplo.invalid/x)'; alvo.p.strokeW = '3; color: blue';
  await page.evaluate(d => importCapture(d), dados);
  const p = await page.evaluate(() => { const p = scr().els.find(e => e.p.text === 'oi').p; return { strokeW: p.strokeW, strokeC: p.strokeC }; });
  assert.deepEqual(p, { strokeW: undefined, strokeC: undefined });
  assert.doesNotMatch(await page.evaluate(() => exportHTML(cur)), /exemplo\.invalid|text-stroke/);
}));
