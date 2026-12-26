import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { URL_ESTUDIO } from './helpers/estudio.js';

// Celular: gaveta com 1/3 da tela e altura ajustável, botão Excluir; topo sem nome do projeto e com "Layout"
test('celular: gaveta de 1/3 ajustável pela alça, botão Excluir e topo enxuto', async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(); const erros = [];
    page.on('pageerror', e => erros.push(e.message));
    await page.goto(URL_ESTUDIO); await page.evaluate(() => localStorage.clear()); await page.reload();
    await page.waitForSelector('body[data-pronto]');

    assert.equal(await page.locator('#pname').count(), 0, 'o nome do projeto saiu do topo');
    assert.equal((await page.textContent('label.lay > span')).trim(), 'Layout ▾', 'o topo mostra só "Layout"');

    await page.tap('[data-abre=left]');
    const h0 = await page.evaluate(() => $('#left').offsetHeight);
    assert.ok(Math.abs(h0 - 844 / 3) < 3, `gaveta com cerca de 1/3 da tela (${h0}px)`);

    const a = await page.locator('#alca').boundingBox();
    await page.mouse.move(a.x + a.width / 2, a.y + 10); await page.mouse.down();
    await page.mouse.move(a.x + a.width / 2, a.y - 150, { steps: 5 }); await page.mouse.up();
    const h1 = await page.evaluate(() => $('#left').offsetHeight);
    assert.ok(h1 > h0 + 100, `arrastar a alça para cima aumenta a gaveta (${h0} -> ${h1})`);
    await page.reload(); await page.waitForSelector('body[data-pronto]'); await page.tap('[data-abre=left]');
    assert.equal(await page.evaluate(() => $('#left').offsetHeight), h1, 'a altura escolhida fica salva');

    await page.tap('#pane-comp .tile >> nth=0');   // põe um elemento (fecha a gaveta)
    assert.equal(await page.isDisabled('#delBtn'), false, 'com algo selecionado o Excluir fica ativo');
    const antes = await page.evaluate(() => scr().els.length);
    await page.tap('#delBtn');
    assert.equal(await page.evaluate(() => scr().els.length), antes - 1, 'Excluir remove o elemento selecionado');
    assert.equal(await page.isDisabled('#delBtn'), true, 'sem seleção o Excluir fica desativado');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});
