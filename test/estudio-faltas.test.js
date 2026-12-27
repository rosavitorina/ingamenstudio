// O que não veio na importação tem aviso com o motivo; o papel de parede em html::before (caso do LoLdle) vem junto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { abrirEstudio } from './helpers/estudio.js';

const CAPTURA_JS = path.resolve('editor-telas/captura.js');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const caso = (nome, fn) => test(nome, async () => {
  const c = await abrirEstudio();
  try {
    await c.page.context().route('https://site.teste/**', r => r.request().url().includes('/ok') ? r.fulfill({ status: 200, contentType: 'image/png', body: PNG }) : r.abort());
    await fn(c.page); assert.deepEqual(c.erros, []);
  } finally { await c.browser.close(); }
});
// monta uma página de verdade e passa a mesma captura do Studio nela
async function capturar(page, html) {
  const p = await page.context().browser().newPage(); await p.route('https://site.teste/**', r => r.fulfill({ status: 200, contentType: 'image/png', body: PNG })); await p.setContent(html); await p.addScriptTag({ path: CAPTURA_JS });
  const d = JSON.parse(await p.evaluate(() => capturaPagina({ baixar: false }))); await p.close(); return d;
}
const cap = els => ({ editorTelasCaptura: 1, url: 'https://site.teste/', screen: { name: 'x', w: 390, h: 600, fill: { type: 'solid', c1: '#ffffff' }, els } });
const img = (name, src) => ({ kind: 'image', tag: 'div', name, x: 0, y: 0, w: 50, h: 50, p: { src } });

caso('html::before fixo com imagem vira o fundo, atrás de tudo e na altura da página inteira', async page => {
  const d = await capturar(page, `<style>html::before{content:"";position:fixed;inset:0;z-index:-1;background:url(https://site.teste/ok.png) center/cover}body{margin:0;height:3000px}</style><h1>Oi</h1>`);
  const [f, ...resto] = d.screen.els;
  assert.equal(f.name, 'fundo da página'); assert.match(f.p.fill.css, /site\.teste\/ok\.png/);
  assert.deepEqual([f.x, f.y, f.w, f.h], [0, 0, d.screen.w, d.screen.h]); assert.ok(d.screen.h >= 3000);
  assert.ok(resto.some(e => e.p.text === 'Oi')); assert.deepEqual(d.perdidas, []);
});

caso('body::before sem z-index fica atrás do conteúdo; página sem isso não ganha fundo', async page => {
  const d = await capturar(page, `<style>body::before{content:"";position:absolute;inset:0;background:#123456}h1{position:relative}</style><h1>Oi</h1>`);
  assert.equal(d.screen.els[0].name, 'fundo da página');
  assert.equal((await capturar(page, '<h1>Oi</h1>')).screen.els.some(e => e.name === 'fundo da página'), false);
});

caso('a janela diz o que faltou, por motivo, e continua aberta até a pessoa fechar', async page => {
  await page.evaluate(d => importCapture(d), { ...cap([img('imagem', 'https://site.teste/ok.png'), img('imagem', 'https://site.teste/pasta/bloqueada.png'), img('vídeo', ''),
    { kind: 'box', tag: 'div', name: 'iframe (não capturado)', x: 0, y: 0, w: 50, h: 50, p: {} }]), perdidas: ['https://site.teste/enfeite.svg', 7] });
  await page.waitForSelector('#mbox .falta');
  assert.deepEqual(await page.$$eval('#mbox .falta h3', h => h.map(x => x.textContent)), ['1 imagem não abriu', '1 imagem de enfeite ficou de fora', '1 imagem ou vídeo veio vazio', '1 conteúdo de outro site não veio']);
  assert.deepEqual(await page.$$eval('#mbox .faltam code', c => c.map(x => x.textContent)), ['bloqueada.png', 'enfeite.svg']);
  await page.waitForTimeout(3000); assert.ok(await page.isVisible('#mbox .falta'), 'não some sozinha');
  assert.equal(await page.evaluate(() => JSON.stringify(project).includes('enfeite.svg')), false, 'a lista não fica no projeto');
});

caso('tudo veio: nenhuma janela', async page => {
  await page.evaluate(d => importCapture(d), cap([img('imagem', 'https://site.teste/ok.png')])); await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => document.querySelector('#modal').classList.contains('on')), false);
});

caso('nome de arquivo com HTML aparece como texto', async page => {
  await page.evaluate(d => importCapture(d), { ...cap([img('imagem', 'https://site.teste/ok.png')]), perdidas: ['https://site.teste/%3Cimg src=x onerror=window.mal=1%3E.png'] });
  await page.waitForSelector('#mbox .falta');
  assert.equal(await page.locator('#mbox .falta img').count(), 0); assert.equal(await page.evaluate(() => window.mal), undefined);
});
