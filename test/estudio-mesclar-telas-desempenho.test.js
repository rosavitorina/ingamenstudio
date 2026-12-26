import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio } from './helpers/estudio.js';

const caso = (nome, fn) => test(nome, async () => {
  const ctx = await abrirEstudio();
  try { await fn(ctx); assert.deepEqual(ctx.erros, []); } finally { await ctx.browser.close(); }
});

caso('mesclar com o de baixo: o texto sobre o balão junta com o balão, não com o que está longe', async ({ page }) => {
  const r = await page.evaluate(() => {
    addAt('shape:rect', 600, 600); const longe = sel[0];
    addAt('c:card', 200, 200); const balao = sel[0];
    addAt('c:p', 200, 200); const texto = sel[0];
    sel = [texto]; renderInspector();
    const botao = document.querySelector('[data-act=mergedown]');
    return { longe, balao, texto, titulo: botao?.title };
  });
  assert.match(r.titulo, /Card/);
  await page.click('[data-act=mergedown]');
  const depois = await page.evaluate(() => scr().els.map(e => [e.kind, (e.parts || []).map(p => p.kind)]));
  assert.deepEqual(depois, [['shape', []], ['merge', ['box', 'text']]]);
  // sem nada atrás: o botão não aparece e o atalho avisa
  await page.evaluate(id => { sel = [id]; renderInspector(); }, r.longe);
  assert.equal(await page.locator('[data-act=mergedown]').count(), 0);
  await page.keyboard.press('Control+e');
  assert.match(await page.textContent('#toast'), /Não há nada logo atrás/);
});

caso('telas: marcar várias e excluir de uma vez; todas deixa uma em branco; Ctrl+Z desfaz', async ({ page }) => {
  await page.evaluate(() => { for (let i = 0; i < 3; i++) { project.screens.push(newScreen('Extra ' + i, 390, 844)); } commit(); render(); });
  await page.click('#tabs [data-tab=screens]');
  const total = await page.evaluate(() => project.screens.length);
  page.on('dialog', d => d.accept());
  const ids = await page.evaluate(() => project.screens.filter(s => s.name.startsWith('Extra')).map(s => s.id));
  await page.check(`[data-marca="${ids[0]}"]`); await page.check(`[data-marca="${ids[2]}"]`);
  await page.click('[data-sa=delmarc]');
  assert.deepEqual(await page.evaluate(() => project.screens.map(s => s.name).filter(n => n.startsWith('Extra'))), ['Extra 1']);
  assert.equal(await page.evaluate(() => project.screens.length), total - 2);
  await page.check('#marcarTodas');
  assert.match(await page.textContent('[data-sa=delmarc]'), /todas/);
  await page.click('[data-sa=delmarc]');
  assert.deepEqual(await page.evaluate(() => project.screens.map(s => [s.name, s.els.length])), [['Tela 1', 0]]);
  await page.keyboard.press('Control+z');
  assert.equal(await page.evaluate(() => project.screens.length), total - 2);
});

caso('desempenho: imagens grandes entram uma vez só no desfazer, e projeto acima de 5 MB continua salvando', async ({ page }) => {
  const r = await page.evaluate(() => {
    const img = 'data:image/png;base64,' + 'A'.repeat(6e6);   // ~6 MB: o localStorage recusa
    addAt('c:img', 100, 100); byId(sel[0]).p.src = img; commit();
    const antes = hist[hi].length;
    for (let i = 0; i < 30; i++) { byId(sel[0]).x++; commit(); }
    const passo = hist[hi].length;
    for (let i = 0; i < 30; i++) undo();
    return { antes, passo, volta: byId(sel[0])?.p.src === img, total: hist.reduce((t, h) => t + h.length, 0), n: hist.length };
  });
  assert.ok(r.passo < 50000, `cada passo do desfazer guarda só a referência da imagem (${r.passo} caracteres)`);
  assert.ok(r.n >= 32, 'os 30 passos ficaram guardados');
  assert.ok(r.volta, 'desfazer devolve a imagem inteira');
  await page.waitForFunction(() => /Salvo às/.test($('#autosave').textContent) && localStorage.getItem('editor-telas:v1') === '{"idb":1}', null, { timeout: 10000 });
  await page.reload();
  await page.waitForFunction(() => typeof project !== 'undefined' && project && scr().els.some(e => e.p.src?.length > 6e6), null, { timeout: 10000 });
});
