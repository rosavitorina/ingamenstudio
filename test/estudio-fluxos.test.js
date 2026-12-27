import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirEstudio, retanguloDe, els, adicionar } from './helpers/estudio.js';
import { compararCanvasComExport } from './helpers/fidelidade.js';

const caso = (nome, fn, opcoes) => test(nome, async () => {
  const ctx = await abrirEstudio(opcoes);
  try { await fn(ctx); assert.deepEqual(ctx.erros, []); } finally { await ctx.browser.close(); }
});
const grande = { largura: 2400, altura: 1400 };

/* ---------- fidelidade: o HTML exportado fica idêntico ao canvas ---------- */
caso('HTML exportado é visualmente idêntico ao canvas (templates e todos os componentes)', async ({ page }) => {
  const telas = await page.evaluate(() => {
    project.screens.push(tplLanding());
    const S = newScreen('Todos', 1600, 1100); project.screens.push(S);
    const chaves = [...Object.values(COMPS).flat().map(c => 'c:' + c.id), ...Object.keys(SHAPES).map(s => 'shape:' + s), 'icon:home', 'emoji:😀'];
    chaves.forEach((k, i) => { const { el } = createEl(k); el.w = Math.min(el.w, 180); el.h = Math.min(el.h, 150); el.x = 10 + (i % 8) * 195; el.y = 10 + Math.floor(i / 8) * 180; S.els.push(el); });
    commit(); render();
    return project.screens.map(s => [s.id, s.name]);
  });
  for (const [id, nome] of telas) {
    const r = await compararCanvasComExport(page, id);
    assert.ok(r.pct < 0.2, `${nome}: ${r.pct.toFixed(2)}% dos pixels diferem do canvas`);
  }
}, grande);

caso('controle negativo: a comparação de pixels detecta um export quebrado', async ({ page }) => {
  const id = await page.evaluate(() => project.screens[0].id);
  const r = await compararCanvasComExport(page, id, { mutarHtml: h => h.replace(/background:/g, 'xbackground:') });
  assert.ok(r.pct > 1, `diferença medida: ${r.pct}%`);
}, { ...grande, vazio: false });

/* ---------- telas, dispositivo, zoom, grade ---------- */
caso('telas: adicionar, renomear (duplo clique), duplicar, excluir e templates', async ({ page }) => {
  await page.click('#tabs [data-tab="screens"]');
  const n0 = await page.evaluate(() => project.screens.length);
  await page.selectOption('#newDev', '0');
  await page.click('[data-sa="new"]');
  assert.equal(await page.evaluate(() => project.screens.length), n0 + 1);
  const id = await page.evaluate(() => cur);
  page.once('dialog', d => d.accept('Checkout'));
  await page.dblclick(`.scr[data-sid="${id}"] .n`);
  assert.equal(await page.evaluate(id => project.screens.find(s => s.id === id).name, id), 'Checkout');
  await page.click(`.scr[data-sid="${id}"] [data-sa="dup"]`);
  assert.equal(await page.evaluate(() => project.screens.length), n0 + 2);
  page.once('dialog', d => d.accept());
  await page.click(`.scr[data-sid="${id}"] [data-sa="del"]`);
  assert.equal(await page.evaluate(() => project.screens.length), n0 + 1);
  await page.click('[data-sa="tpl-login"]'); await page.click('[data-sa="tpl-landing"]');
  // o template de Login traz também a tela "Início" (o botão Entrar leva para ela); a landing é uma tela só
  assert.equal(await page.evaluate(() => project.screens.length), n0 + 1 + 2 + 1);
});

caso('dispositivo, retrato/paisagem, zoom e grade respondem', async ({ page }) => {
  await page.selectOption('#device', '0');
  const d0 = await page.evaluate(() => [scr().w, scr().h, DEVICES[0][1], DEVICES[0][2]]);
  assert.deepEqual(d0.slice(0, 2), d0.slice(2));
  await page.click('[data-act="rotate"]');
  assert.deepEqual(await page.evaluate(() => [scr().w, scr().h]), [d0[1], d0[0]]);
  const z0 = await page.evaluate(() => zoom);
  await page.click('[data-act="zin"]'); assert.ok(await page.evaluate(() => zoom) > z0);
  await page.click('[data-act="zout"]'); await page.click('[data-act="zout"]'); assert.ok(await page.evaluate(() => zoom) < z0);
  await page.click('[data-act="zfit"]');
  await page.mouse.move(600, 500); await page.keyboard.down('Control'); await page.mouse.wheel(0, -300); await page.keyboard.up('Control');
  assert.ok(await page.evaluate(() => zoom) > 0);
  await page.check('#gridOn');
  assert.notEqual(await page.evaluate(() => $('#grid').style.background), 'none');
  await page.uncheck('#midOn');
  assert.equal(await page.evaluate(() => $('#mid').style.display), 'none');
});

caso('edição de texto direto no canvas com duplo clique', async ({ page }) => {
  const id = await adicionar(page, 'c:h1');
  const r = await retanguloDe(page, id);
  await page.mouse.dblclick(r.cx, r.cy);
  await page.keyboard.type('Novo título');
  await page.keyboard.press('Escape');
  assert.equal((await els(page))[0].text, 'Novo título');
});

/* ---------- salvar, abrir, exportar ---------- */
caso('salvar .json e abrir de novo devolve o mesmo projeto; arquivo inválido avisa', async ({ page }) => {
  await adicionar(page, 'c:btn'); await adicionar(page, 'shape:star');
  const antes = await page.evaluate(() => JSON.stringify(project));
  await page.click('[data-act="export"]');   // "Baixar projeto (.json)" fica na janela de Exportar (e no Ctrl+S)
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#mbox [data-act="savejson"]')]);
  await page.click('[data-act=close]');
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Control+s')]);
  assert.match(dl2.suggestedFilename(), /\.json$/);
  const arq = await dl.path();
  await page.evaluate(() => { project.screens[0].els.length = 0; project.name = 'outro'; commit(); render(); });
  await page.setInputFiles('#fileOpen', arq);
  await page.waitForFunction(() => project.name !== 'outro');
  assert.equal(await page.evaluate(() => JSON.stringify(project)), antes);
  const ruim = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ed-')), 'x.json');
  for (const conteudo of ['{"nada":1}', 'não é json', '{"screens":[{"id":"a","w":0,"h":0,"els":[]}]}']) {
    fs.writeFileSync(ruim, conteudo);
    await page.setInputFiles('#fileOpen', ruim);
    await page.waitForFunction(() => $('#toast').classList.contains('on') && /inválido/.test($('#toast').textContent));
    assert.equal(await page.evaluate(() => JSON.stringify(project)), antes, 'projeto não pode ser trocado por arquivo inválido');
    await page.evaluate(() => $('#toast').classList.remove('on'));
  }
});

caso('salvamento automático: recarregar a página mantém o projeto', async ({ page }) => {
  await adicionar(page, 'c:btn');
  const antes = await page.evaluate(() => scr().els.length);
  await page.reload();
  assert.equal(await page.evaluate(() => scr().els.length), antes);
});

caso('exportar: o modal mostra o código, copia e baixa um index.html válido', async ({ page, browser }) => {
  await adicionar(page, 'c:btn'); await adicionar(page, 'c:h1');
  await page.click('[data-act="export"]');
  const codigo = await page.inputValue('#code');
  assert.match(codigo, /<!doctype html>/);
  assert.match(codigo, /<button class="tela-1__/);
  assert.match(codigo, /<h1 class="tela-1__/);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-act="dlhtml"]')]);
  assert.equal(dl.suggestedFilename(), 'index.html');
  const p2 = await browser.newPage();
  const erros = []; p2.on('pageerror', e => erros.push(e.message));
  await p2.setContent(codigo); await p2.close();
  assert.deepEqual(erros, []);
});

caso('protótipo: "ao clicar, ir para a tela X" funciona no HTML exportado', async ({ page, browser }) => {
  const id = await adicionar(page, 'c:btn');
  await page.evaluate(() => { const S2 = newScreen('Destino', 390, 844); project.screens.push(S2); commit(); render(); });
  const alvo = await page.evaluate(() => project.screens.at(-1).id);
  await page.evaluate(([id, alvo]) => { byId(id).p.link = alvo; commit(); }, [id, alvo]);
  const html = await page.evaluate(() => exportHTML());
  const p2 = await browser.newPage({ viewport: { width: 1200, height: 1000 } });
  await p2.setContent(html);
  assert.equal(await p2.locator(`#s-${alvo}`).isVisible(), false);
  await p2.click('[data-go]');
  assert.equal(await p2.locator(`#s-${alvo}`).isVisible(), true);
  await p2.close();
});

caso('atalhos (?) e Capturar abrem seus painéis', async ({ page }) => {
  await page.keyboard.press('?');
  assert.match(await page.textContent('#mbox'), /Atalhos/);
  await page.keyboard.press('Escape');
  await page.click('#top [data-act="navegar"]');
  assert.match(await page.textContent('#mbox'), /CAPTURAR/);
});

/* ---------- casos de borda ---------- */
caso('imagem enviada grande demais é reduzida (não estoura o armazenamento)', async ({ page }) => {
  const id = await adicionar(page, 'c:img');
  const arq = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'img-')), 'grande.png');
  const b64 = await page.evaluate(() => { const c = document.createElement('canvas'); c.width = 3200; c.height = 2400; const x = c.getContext('2d'); x.fillStyle = '#c33'; x.fillRect(0, 0, 3200, 2400); return c.toDataURL('image/png').split(',')[1]; });
  fs.writeFileSync(arq, Buffer.from(b64, 'base64'));
  await page.setInputFiles('#right [data-upload="p.src"]', arq);
  await page.waitForFunction(id => /^data:image\//.test(byId(id).p.src || ''), id);
  const dim = await page.evaluate(id => new Promise(ok => { const i = new Image(); i.onload = () => ok([i.width, i.height]); i.src = byId(id).p.src; }), id);
  assert.ok(Math.max(...dim) <= 1600, `dimensões ${dim}`);
});

caso('fonte que falhou ao carregar: o texto continua legível (fonte genérica no export)', async ({ page }) => {
  const id = await adicionar(page, 'c:h1');
  await page.evaluate(id => { byId(id).p.font = 'Fonte Que Nao Existe'; commit(); render(); }, id);
  const html = await page.evaluate(() => exportHTML());
  assert.match(html, /font-family: 'Fonte Que Nao Existe', sans-serif/);
});
