import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio, auditarControles } from './helpers/estudio.js';

test('nenhum controle do Inspetor é de enfeite: todos mudam o canvas ou o HTML exportado', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    const chaves = await page.evaluate(() => [...Object.values(COMPS).flat().map(c => 'c:' + c.id),
      ...Object.keys(SHAPES).map(s => 'shape:' + s), 'icon:home', 'emoji:😀']);
    const mortos = await auditarControles(page, chaves);
    assert.deepEqual(mortos.map(m => `${m.key} → ${m.k}`), []);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('opacidade e valores em % têm limite (não aceitam 1,3 nem negativos)', async () => {
  const { browser, page } = await abrirEstudio();
  try {
    await page.click('.tile[data-key="c:btn"]');
    const campo = page.locator('#right [data-k="p.opacity"]');
    await campo.fill('1.3'); await campo.press('Tab');
    assert.equal(await page.evaluate(() => byId(sel[0]).p.opacity), 1);
    await campo.fill('-2'); await campo.press('Tab');
    assert.equal(await page.evaluate(() => byId(sel[0]).p.opacity), 0);
  } finally { await browser.close(); }
});

test('trocar a forma para "arredondado" já mostra cantos arredondados', async () => {
  const { browser, page } = await abrirEstudio();
  try {
    await page.click('[data-tab="shape"]');
    await page.click('.tile[data-key="shape:rect"]');
    await page.selectOption('#right [data-k="p.shape"]', 'rounded');
    assert.ok(await page.evaluate(() => byId(sel[0]).p.radius) > 0);
  } finally { await browser.close(); }
});

test('gradiente e textura aceitam cor transparente, e desmarcar volta à cor de antes', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await page.click('[data-tab="shape"]');
    await page.click('.tile[data-key="shape:rect"]');
    await page.selectOption('#right [data-k="p.fill.type"]', 'linear');
    const antes = await page.evaluate(() => byId(sel[0]).p.fill.c2);
    await page.check('#right [data-tr="p.fill.c2"]');
    assert.equal(await page.evaluate(() => byId(sel[0]).p.fill.c2), 'transparent');
    assert.match(await page.evaluate(() => fillCSS(byId(sel[0]).p.fill)), /transparent/);
    assert.ok(await page.isDisabled('#right [data-k="p.fill.c2"]'), 'o seletor de cor fica desligado enquanto é transparente');
    await page.uncheck('#right [data-tr="p.fill.c2"]');
    assert.equal(await page.evaluate(() => byId(sel[0]).p.fill.c2), antes);
    // textura com fundo transparente: o poá fica sobre o que estiver atrás, no canvas e no HTML exportado
    await page.selectOption('#right [data-k="p.fill.type"]', 'pattern');
    await page.check('#right [data-tr="p.fill.c1"]');
    assert.match(await page.evaluate(() => fillCSS(byId(sel[0]).p.fill)), /, transparent$/);
    assert.match(await page.evaluate(() => exportHTML()), /transparent/);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('fontes do computador (Arial, Calibri…) aparecem na lista, usam alternativas e não são pedidas ao Google', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await page.click('.tile[data-key="c:h1"]');
    const nomes = await page.$$eval('#right .fopt', o => o.map(x => x.dataset.font));
    for (const f of ['Arial', 'Calibri', 'Times New Roman', 'Georgia', 'Verdana', 'Roboto Slab', 'Noto Sans']) assert.ok(nomes.includes(f), `falta ${f}`);
    await page.click('#right .fopt[data-font="Calibri"]');
    assert.equal(await page.evaluate(() => byId(sel[0]).p.font), 'Calibri');
    assert.match(await page.evaluate(() => $(`#els [data-id="${sel[0]}"]`).getAttribute('style') + $(`#els [data-id="${sel[0]}"]`).innerHTML), /'Calibri', Carlito/);
    const html = await page.evaluate(() => exportHTML());
    assert.match(html, /'Calibri', Carlito/);
    assert.doesNotMatch(html, /family=Calibri/, 'Calibri não existe no Google Fonts');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('mais de 200 ícones, com busca em português sem acento e marcas preenchidas', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    assert.ok(await page.evaluate(() => Object.keys(ICONS).length) >= 200);
    assert.deepEqual(await page.evaluate(() => Object.keys(ICONS).filter(n => /<use/.test(ICONS[n]))), [], 'ícone que aponta para outro símbolo aparece vazio');
    await page.click('[data-tab="icon"]');
    await page.fill('#iconSearch', 'casa');
    const casa = await page.$$eval('#iconTiles .tile', t => t.map(x => x.dataset.key));
    assert.ok(casa.includes('icon:home') && casa.includes('icon:house'), casa.join());
    await page.fill('#iconSearch', 'cafe');   // sem acento acha "café"
    assert.deepEqual(await page.$$eval('#iconTiles .tile', t => t.map(x => x.dataset.key)), ['icon:coffee']);
    await page.fill('#iconSearch', 'instagram');
    await page.dragAndDrop('#iconTiles .tile[data-key="icon:instagram"]', '#stage');
    assert.match(await page.evaluate(() => exportHTML()), /fill="currentColor" stroke="none"/);
    await page.fill('#iconSearch', 'xyzzz');
    assert.match(await page.textContent('#iconTiles'), /Nenhum ícone/);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});
