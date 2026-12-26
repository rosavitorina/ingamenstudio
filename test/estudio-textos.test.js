import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio } from './helpers/estudio.js';

test('botão Textos: leva os textos das telas, guarda o que foi escrito e aplica de volta no estúdio', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await page.evaluate(() => {
      project.screens = [scr()];   // só a tela de teste (o projeto inicial traz outra)
      addAt('c:h1', 300, 100); byId(sel[0]).p.text = 'Bem-vinda';
      addAt('c:btn', 300, 300); byId(sel[0]).p.text = 'Continuar';
      addAt('c:p', 300, 400); const r = byId(sel[0]); r.p.text = 'Texto com negrito'; r.p.html = 'Texto com <b>negrito</b>';
      addAt('c:h1', 300, 500); byId(sel[0]).p.text = '100%';   // sem letra: fica de fora
      commit(); render();
    });
    const [pop] = await Promise.all([page.waitForEvent('popup'), page.click('#top [data-act=textos]')]);
    const errosPop = []; pop.on('pageerror', e => errosPop.push(e.message));
    await pop.waitForSelector('.linha');
    assert.equal(await pop.locator('.linha').count(), 3);
    assert.match(await pop.textContent('#status'), /3 textos de 1 tela/);
    assert.match(await pop.textContent('.avisos'), /1 texto\(s\) têm negrito/);
    assert.ok(await pop.isVisible('#aplicar'));
    assert.deepEqual(await pop.$$eval('.linha .tipo', t => t.map(x => x.textContent)), ['título', 'botão', 'texto']);

    await pop.click('button[data-lang="en"]');
    await pop.locator('.linha', { hasText: 'Bem-vinda' }).locator('textarea[data-lang="en"]').fill('Welcome');
    await pop.locator('.linha', { hasText: 'Texto com negrito' }).locator('textarea[data-lang="en"]').fill('Bold text');
    await pop.click('#aplicar');
    await pop.waitForFunction(() => /2 texto\(s\) trocado/.test(document.querySelector('#status').textContent));
    const textos = await page.evaluate(() => scr().els.map(e => [e.p.text, e.p.html || null]));
    assert.deepEqual(textos, [['Welcome', null], ['Continuar', null], ['Bold text', null], ['100%', null]]);
    await page.keyboard.press('Control+z');
    assert.equal(await page.evaluate(() => scr().els[0].p.text), 'Bem-vinda', 'Ctrl+Z desfaz');

    // abrir de novo: o que foi escrito continua lá
    await page.click('#top [data-act=textos]');
    await pop.waitForFunction(() => /^3 textos/.test(document.querySelector('#status').textContent));
    await pop.click('button[data-lang="en"]');
    assert.equal(await pop.locator('.linha', { hasText: 'Bem-vinda' }).locator('textarea[data-lang="en"]').inputValue(), 'Welcome');
    await pop.screenshot({ path: process.env.TEMP + '/textos-sakura.png' });
    assert.deepEqual(errosPop, []); assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});
