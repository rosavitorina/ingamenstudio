import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio } from './helpers/estudio.js';

// fundo (tela toda) < texto; uma forma criada por último fica na frente do texto.
const montar = page => page.evaluate(() => {
  const S = scr(); S.els.length = 0;
  const mk = (key, nome, x, y, w, h) => { addAt(key, 0, 0); const e = byId(sel[0]); Object.assign(e, {name: nome, x, y, w, h}); return e.id; };
  const ids = {fundo: mk('c:box', 'Fundo', 0, 0, S.w, S.h), longe: mk('c:box', 'Longe', 0, S.h - 40, 30, 30), texto: mk('c:p', 'Texto', 40, 40, 200, 60), forma: mk('c:box', 'Forma', 60, 50, 80, 80)};
  render(); return ids;
});
const ordem = page => page.evaluate(() => scr().els.map(e => e.name));

test('ordem: recuar um passo põe a forma entre o texto e o fundo, e o menu escolhe a posição', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    const ids = await montar(page);
    assert.deepEqual(await ordem(page), ['Fundo', 'Longe', 'Texto', 'Forma']);
    await page.evaluate(id => { sel = [id]; afterSel(); }, ids.forma);
    await page.click('#right [data-act="bwd"]');
    assert.deepEqual(await ordem(page), ['Fundo', 'Longe', 'Forma', 'Texto'], 'passa para trás do texto, mas continua na frente do fundo');
    await page.click('#right [data-act="bwd"]');
    assert.deepEqual(await ordem(page), ['Forma', 'Fundo', 'Longe', 'Texto'], 'pula o "Longe" (não encosta) e passa para trás do fundo');
    await page.click('#right [data-act="fwd"]');
    assert.deepEqual(await ordem(page), ['Fundo', 'Forma', 'Longe', 'Texto']);

    // menu: o selecionado mostra quem está logo abaixo
    assert.equal(await page.inputValue('#ordemSel'), ids.fundo);
    await page.selectOption('#ordemSel', ids.texto);
    assert.deepEqual(await ordem(page), ['Fundo', 'Longe', 'Texto', 'Forma']);
    await page.selectOption('#ordemSel', '_fundo');
    assert.deepEqual(await ordem(page), ['Forma', 'Fundo', 'Longe', 'Texto']);

    // atalhos: Ctrl+] um passo, Ctrl+Shift+] frente de tudo
    await page.mouse.click(1500, 950); await page.evaluate(id => { sel = [id]; afterSel(); document.activeElement?.blur(); }, ids.forma);
    await page.keyboard.press('Control+BracketRight');
    assert.deepEqual(await ordem(page), ['Fundo', 'Forma', 'Longe', 'Texto']);
    await page.keyboard.press('Control+Shift+BracketRight');
    assert.deepEqual(await ordem(page), ['Fundo', 'Longe', 'Texto', 'Forma']);

    // desfazer volta a ordem
    await page.keyboard.press('Control+z');
    assert.deepEqual(await ordem(page), ['Fundo', 'Forma', 'Longe', 'Texto']);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});
