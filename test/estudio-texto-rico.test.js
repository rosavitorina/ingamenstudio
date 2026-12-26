import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio } from './helpers/estudio.js';
import { compararCanvasComExport } from './helpers/fidelidade.js';

// Seleciona as letras [ini, fim) do texto em edição
const selecionar = (page, ini, fim) => page.evaluate(([a, b]) => {
  const t = document.querySelector('#els .t[contenteditable=true]'), w = document.createTreeWalker(t, NodeFilter.SHOW_TEXT);
  let n, pos = 0, r = document.createRange(), ok = 0;
  while ((n = w.nextNode())) {
    const L = n.textContent.length;
    if (!ok && a <= pos + L) { r.setStart(n, a - pos); ok = 1; }
    if (ok && b <= pos + L) { r.setEnd(n, b - pos); break; }
    pos += L;
  }
  getSelection().removeAllRanges(); getSelection().addRange(r); t.dispatchEvent(new Event('mouseup'));
}, [ini, fim]);

test('texto: negrito, itálico, sublinhado, riscado e cor só nas letras selecionadas', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await page.evaluate(() => { const S = scr(); addAt('c:p', 200, 200); const el = byId(sel[0]); el.p.text = 'Olá mundo bonito'; el.w = 360; el.h = 60; el.p.weight = 400; render(); });
    const id = await page.evaluate(() => sel[0]);
    await page.waitForTimeout(300);
    await page.locator(`#els .el[data-id="${id}"]`).dblclick();
    await page.waitForSelector('#rtbar.on');
    await selecionar(page, 4, 9);               // "mundo"
    await page.click('#rtbar [data-rt=bold]');
    await selecionar(page, 10, 16);             // "bonito"
    await page.click('#rtbar [data-rt=italic]');
    await page.click('#rtbar [data-rt=underline]');
    await selecionar(page, 0, 3);               // "Olá"
    await page.evaluate(() => { const c = $('#rtCor'); c.dispatchEvent(new MouseEvent('mousedown', {bubbles: true})); c.value = '#741b2f'; c.dispatchEvent(new Event('input', {bubbles: true})); });
    await page.mouse.click(1500, 900);          // clicar fora termina a edição
    const p = await page.evaluate(id => byId(id).p, id);
    assert.equal(p.text, 'Olá mundo bonito', 'o texto puro continua igual');
    assert.match(p.html, /<b>mundo<\/b>/);
    assert.match(p.html, /<i><u>bonito<\/u><\/i>|<u><i>bonito<\/i><\/u>|<i>.*<u>bonito/);
    assert.match(p.html, /<span style="color: (rgb\(116, 27, 47\)|#741b2f)">Olá<\/span>/);
    assert.ok(!(await page.isVisible('#rtbar')), 'a barrinha some ao terminar');
    const html = await page.evaluate(() => exportHTML(cur));
    assert.match(html, /<b>mundo<\/b>/, 'o HTML exportado leva a formatação');
    const { pct } = await compararCanvasComExport(page, await page.evaluate(() => cur));
    assert.ok(pct < 1, `canvas e export iguais (diferença ${pct}%)`);

    // limpeza: nada de script, atributos ou estilos fora da lista
    const limpo = await page.evaluate(() => limparRico('<b onclick="x()">a</b><img src=x onerror=alert(1)><script>alert(1)</script><span style="color:red;background:url(x)">c</span><span style="color: rgb(1, 2, 3)">d</span><a href="javascript:x">e</a>&lt;f&gt;'));
    assert.equal(limpo, '<b>a</b>c<span style="color: rgb(1, 2, 3)">d</span>e&lt;f&gt;');

    // mudar o texto pelo Inspetor troca o texto todo e tira a formatação dos trechos
    await page.evaluate(id => { sel = [id]; afterSel(); }, id);
    const ta = page.locator('#right textarea[data-k="p.text"]');
    await ta.fill('Outro');
    assert.equal(await page.evaluate(id => byId(id).p.html, id), undefined);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});
