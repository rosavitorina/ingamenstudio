import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirEstudio } from './helpers/estudio.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FONTE = fs.readFileSync(path.join(raiz, 'marca/fontes/dela-400.woff2'));

// Fontes do Google respondidas aqui, sem rede. `semFontes` derruba as duas.
async function fontesFalsas(page, { semFontes = false } = {}) {
  await page.route('https://fonts.googleapis.com/**', r => semFontes ? r.abort() : r.fulfill({
    status: 200, contentType: 'text/css', headers: { 'access-control-allow-origin': '*' },
    body: '@font-face{font-family:Inter;src:url(https://fonts.gstatic.com/t.woff2) format("woff2")}' }));
  await page.route('https://fonts.gstatic.com/**', r => semFontes ? r.abort() : r.fulfill({
    status: 200, contentType: 'font/woff2', headers: { 'access-control-allow-origin': '*' }, body: FONTE }));
}

const caso = (nome, fn, { semFontes } = {}) => test(nome, async () => {
  const ctx = await abrirEstudio();
  try { await fontesFalsas(ctx.page, { semFontes }); await fn(ctx); assert.deepEqual(ctx.erros, []); } finally { await ctx.browser.close(); }
});

// Monta a tela atual: tamanho, fundo e retângulos { x, y, w, h, cor, hidden, anim }.
const montar = (page, tela) => page.evaluate(({ w, h, fundo, nome, retangulos = [] }) => {
  const S = scr(); S.w = w; S.h = h; S.fill = fundo ? { type: 'solid', c1: fundo } : { type: 'none' }; if (nome) S.name = nome;
  S.els.length = 0;
  for (const r of retangulos) {
    addAt('shape:rect', 0, 0); const el = byId(sel[0]);
    Object.assign(el, { x: r.x, y: r.y, w: r.w, h: r.h, hidden: !!r.hidden });
    Object.assign(el.p, { fill: { type: 'solid', c1: r.cor }, borderW: 0, radius: 0, shadow: { on: false }, opacity: 1 });
    if (r.anim) el.p.anim = r.anim;
  }
  sel = []; commit(); render();
}, tela);

// Gera o PNG na página e devolve { w, h, px(x, y) -> [r, g, b, a], phys: [x, y, unidade] | null }.
async function pngDe(page) {
  const r = await page.evaluate(async () => {
    const res = await telaParaPng(scr().id);
    if (res.erro) return { erro: res.erro };
    const bytes = new Uint8Array(await res.blob.arrayBuffer());
    const bmp = await createImageBitmap(res.blob);
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height;
    const x = c.getContext('2d'); x.drawImage(bmp, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    let phys = null;
    for (let i = 8; i < bytes.length;) {
      const len = (bytes[i] << 24 | bytes[i + 1] << 16 | bytes[i + 2] << 8 | bytes[i + 3]) >>> 0;
      const tipo = String.fromCharCode(...bytes.slice(i + 4, i + 8));
      if (tipo === 'pHYs') { const v = new DataView(bytes.buffer, i + 8, 9); phys = [v.getUint32(0), v.getUint32(4), v.getUint8(8)]; }
      i += 12 + len;
    }
    return { w: c.width, h: c.height, dados: Array.from(d), phys };
  });
  if (r.erro) return r;
  return { ...r, px: (x, y) => r.dados.slice((y * r.w + x) * 4, (y * r.w + x) * 4 + 4) };
}
const perto = (a, b, tol = 8) => a.every((v, i) => Math.abs(v - b[i]) <= tol);

caso('nomes de arquivo', async ({ page }) => {
  const n = await page.evaluate(() => [
    nomePng({ name: 'rosa', w: 378, h: 586 }, 'cm'),
    nomePng({ name: 'a/b:c', w: 384, h: 192 }, 'pol'),
    nomePng({ name: 'x', w: 378, h: 378 }, 'px'),
  ]);
  assert.deepEqual(n, ['rosa 10x15,5cm.png', 'a-b-c 4x2pol.png', 'x 10x10cm.png']);
});

caso('PNG a 300 dpi do tamanho da régua; escondido não entra', async ({ page }) => {
  await montar(page, { w: 378, h: 189, fundo: '#ffffff', retangulos: [
    { x: 0, y: 0, w: 189, h: 189, cor: '#ff0000' },
    { x: 189, y: 0, w: 189, h: 189, cor: '#0000ff', hidden: true },
  ] });
  const p = await pngDe(page);
  assert.ok(!p.erro, p.erro);
  assert.deepEqual([p.w, p.h], [Math.round(378 * 3.125), Math.round(189 * 3.125)]);
  assert.ok(perto(p.px(100, 100), [255, 0, 0, 255]), `vermelho: ${p.px(100, 100)}`);
  assert.ok(perto(p.px(1000, 100), [255, 255, 255, 255]), `branco: ${p.px(1000, 100)}`);
  assert.deepEqual(p.phys, [11811, 11811, 1]);
});

caso('tela sem fundo sai transparente', async ({ page }) => {
  await montar(page, { w: 100, h: 100, fundo: null });
  const p = await pngDe(page);
  assert.ok(!p.erro, p.erro);
  assert.equal(p.px(10, 10)[3], 0);
});

caso('animação não some', async ({ page }) => {
  await montar(page, { w: 100, h: 100, fundo: '#ffffff', retangulos: [
    { x: 0, y: 0, w: 100, h: 100, cor: '#ff0000', anim: { type: 'fade-in', dur: 1, delay: 0, loop: false } },
  ] });
  const p = await pngDe(page);
  assert.ok(!p.erro, p.erro);
  assert.ok(perto(p.px(150, 150), [255, 0, 0, 255]), `vermelho: ${p.px(150, 150)}`);
});

caso('botão baixa com o nome certo', async ({ page }) => {
  await montar(page, { w: 378, h: 586, fundo: '#ffffff', nome: 'rosa' });
  await page.selectOption('#rulUnit', 'cm');
  await page.click('[data-act="export"]');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="dlpng"]')]);
  assert.equal(dl.suggestedFilename(), 'rosa 10x15,5cm.png');
  await page.waitForFunction(() => !document.querySelector('[data-act=dlpng]').disabled);
  assert.match(await page.textContent('[data-act=dlpng]'), /^Imprimir ou postar.*Baixar PNG \(tamanho real\)$/, 'o cartão volta inteiro depois de gerar');
});

caso('sem internet para as fontes, avisa e não baixa', async ({ page }) => {
  await montar(page, { w: 100, h: 100, fundo: '#ffffff' });
  await page.context().setOffline(true);
  await page.click('[data-act="export"]');
  let baixou = false; page.on('download', () => { baixou = true; });
  await page.click('[data-act="dlpng"]');
  await page.waitForSelector('.erro-png');
  const aviso = await page.textContent('.erro-png');
  assert.match(aviso, /fontes/); assert.match(aviso, /internet/);
  await page.waitForTimeout(2000);
  assert.equal(baixou, false);
}, { semFontes: true });

caso('imagem que não pode ser copiada, avisa', async ({ page }) => {
  // o Playwright deixa passar resposta simulada sem CORS; recusar a cópia cai no mesmo erro do fetch que o bloqueio de CORS
  await page.route('https://exemplo.invalid/**', r => r.abort());
  await montar(page, { w: 100, h: 100, fundo: '#ffffff' });
  await page.evaluate(() => { addAt('c:img', 50, 50); byId(sel[0]).p.src = 'https://exemplo.invalid/a.png'; sel = []; commit(); render(); });
  const p = await pngDe(page);
  assert.match(p.erro || '', /imagem/);
});

caso('tela grande demais, avisa com o máximo', async ({ page }) => {
  await montar(page, { w: 390, h: 6000, fundo: '#ffffff' });
  const p = await pngDe(page);
  assert.match(p.erro || '', /grande/);
  assert.match(p.erro, /5242/);
});

// ===== ajustes da revisão =====
const texto = (page, { x, y, w, h, txt, fonte, tam = 60 }) => page.evaluate(o => {
  addAt('c:h1', 0, 0); const el = byId(sel[0]);
  Object.assign(el, { x: o.x, y: o.y, w: o.w, h: o.h });
  Object.assign(el.p, { text: o.txt, font: o.fonte, size: o.tam, color: '#000000', fill: { type: 'none' }, shadow: { on: false } });
  sel = []; commit(); render();
}, { x, y, w, h, txt, fonte, tam });

caso('recorte não impede o PNG e o furo sai vazado', async ({ page }) => {
  await montar(page, { w: 100, h: 100, fundo: '#ffffff', retangulos: [{ x: 0, y: 0, w: 100, h: 100, cor: '#ff0000' }] });
  await page.evaluate(() => { const el = scr().els[0]; el.p.cuts = { w: 100, h: 100, items: [{ t: 'r', w: 40, h: 40, m: [1, 0, 0, 1, 30, 30] }] }; commit(); render(); });
  const p = await pngDe(page);
  assert.ok(!p.erro, p.erro);
  assert.ok(perto(p.px(20, 20), [255, 0, 0, 255]), `fora do furo: ${p.px(20, 20)}`);
  assert.ok(perto(p.px(156, 156), [255, 255, 255, 255]), `no furo aparece o fundo: ${p.px(156, 156)}`);
});

caso('imagem de outro site num estilo da peça (pintar só o desenho) avisa', async ({ page }) => {
  await page.route('https://exemplo.invalid/**', r => r.abort());
  await montar(page, { w: 100, h: 100, fundo: '#ffffff' });
  await page.evaluate(() => { addAt('c:img', 50, 50); const el = byId(sel[0]); el.p.src = 'https://exemplo.invalid/a.png'; el.p.bgClip = 'text'; el.p.fill = { type: 'solid', c1: '#ff0000' }; sel = []; commit(); render(); });
  assert.match(await page.evaluate(() => exportHTML(scr().id)), /mask: url\(&quot;https:\/\/exemplo|mask: url\("https:\/\/exemplo/, 'o teste monta a máscara num estilo da peça');
  const p = await pngDe(page);
  assert.match(p.erro || '', /imagem/);
});

caso('imagem de outro site em outra tela não bloqueia esta', async ({ page }) => {
  await page.route('https://exemplo.invalid/**', r => r.abort());
  await montar(page, { w: 100, h: 100, fundo: '#ffffff' });
  await page.evaluate(() => {
    const atual = scr().id; project.screens.push({ ...structuredClone(scr()), id: 'outra', name: 'Outra', els: [] }); go('outra');
    addAt('shape:rect', 50, 50); byId(sel[0]).p.fill = { type: 'image', src: 'https://exemplo.invalid/a.png' }; sel = []; commit(); go(atual); render();
  });
  const p = await pngDe(page);
  assert.ok(!p.erro, p.erro);
});

caso('fonte capturada de site que não deixa copiar: só bloqueia se a tela usa, e diz o site', async ({ page }) => {
  await page.route('https://fontes.exemplo.invalid/**', r => r.abort());
  await montar(page, { w: 400, h: 100, fundo: '#ffffff' });
  await page.evaluate(() => { project.fontLinks = ['https://fontes.exemplo.invalid/css?family=Minha+Fonte']; commit(); });
  let p = await pngDe(page);
  assert.ok(!p.erro, `fonte que a tela não usa não bloqueia: ${p.erro}`);
  await texto(page, { x: 0, y: 0, w: 400, h: 100, txt: 'Olá', fonte: 'Minha Fonte' });
  p = await pngDe(page);
  assert.match(p.erro || '', /fontes\.exemplo\.invalid/);
  assert.doesNotMatch(p.erro, /internet/, 'online, o problema não é a internet');
});

caso('o dpi não sai duplicado mesmo se o PNG já tiver pHYs', async ({ page }) => {
  const r = await page.evaluate(async () => {
    await montarVazio(); const { blob } = await telaParaPng(scr().id);
    const b = comPhys(comPhys(new Uint8Array(await blob.arrayBuffer()), 72), 300);
    const achados = [];
    for (let i = 8; i < b.length;) { const len = (b[i] << 24 | b[i + 1] << 16 | b[i + 2] << 8 | b[i + 3]) >>> 0; const t = String.fromCharCode(...b.slice(i + 4, i + 8)); if (t === 'pHYs') achados.push(new DataView(b.buffer, i + 8, 4).getUint32(0)); i += 12 + len; }
    return achados;
    async function montarVazio() { const S = scr(); S.w = 10; S.h = 10; S.els.length = 0; commit(); }
  });
  assert.deepEqual(r, [11811]);
});

caso('a fonte embutida aparece no PNG', async ({ page }) => {
  await montar(page, { w: 400, h: 100, fundo: '#ffffff' });
  await texto(page, { x: 0, y: 0, w: 400, h: 100, txt: 'MMMM', fonte: 'Inter' });
  const a = await pngDe(page);
  await page.evaluate(() => { scr().els[0].p.font = 'sans-serif'; commit(); render(); });
  const b = await pngDe(page);
  assert.ok(!a.erro && !b.erro, a.erro || b.erro);
  let dif = 0;
  for (let i = 0; i < a.dados.length; i += 4) if (Math.abs(a.dados[i] - b.dados[i]) > 64) dif++;
  assert.ok(dif > 2000, `com a fonte embutida o texto muda de forma (${dif} pixels diferentes)`);
});

caso('traço de 1 px sai nítido, desenhado na escala e não ampliado', async ({ page }) => {
  await montar(page, { w: 40, h: 40, fundo: '#ffffff', retangulos: [{ x: 0, y: 10, w: 40, h: 1, cor: '#000000' }] });
  const p = await pngDe(page);
  const col = Array.from({ length: 12 }, (_, k) => p.px(60, 28 + k)[0]);   // linhas 28..39; o traço vai de 31,25 a 34,375
  assert.ok(col[4] < 40 && col[5] < 40, `miolo do traço escuro: ${col}`);
  assert.ok(col[0] > 215 && col[8] > 215, `fora do traço branco: ${col}`);
  assert.ok(col.filter(v => v > 40 && v < 215).length <= 2, `no máximo 2 linhas de borda cinza: ${col}`);
});

caso('url que é pedaço de outra: cada uma vira o seu conteúdo', async ({ page }) => {
  await page.route('https://x.invalid/**', r => r.fulfill({ status: 200, contentType: 'text/plain', body: r.request().url().endsWith('v=2') ? 'B' : 'A' }));
  const css = await page.evaluate(() => embutirCss('.a{background:url(https://x.invalid/a.png)}.b{background:url("https://x.invalid/a.png?v=2")}.c{mask:url("data:image/svg+xml,%3Csvg mask=%22url(%23m)%22%3E")}', location.href));
  assert.doesNotMatch(css, /https:/);
  assert.match(css, /\.a\{background:url\("?data:text\/plain;base64,QQ==/);
  assert.match(css, /\.b\{background:url\("?data:text\/plain;base64,Qg==/);
  assert.match(css, /url\(%23m\)/, 'o url de dentro do data: fica como estava');
});
