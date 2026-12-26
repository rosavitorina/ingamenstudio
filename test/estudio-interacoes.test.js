import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio, retanguloDe, doProjeto, els, selecionados, adicionar } from './helpers/estudio.js';

// Cada teste abre o estúdio limpo, roda `fn` e confere que não houve erro de console.
const caso = (nome, fn) => test(nome, async () => {
  const ctx = await abrirEstudio();
  try { await fn(ctx); assert.deepEqual(ctx.erros, []); } finally { await ctx.browser.close(); }
});

caso('arrastar da paleta para a tela cria o elemento onde soltei', async ({ page }) => {
  const antes = (await els(page)).length;
  const alvo = await doProjeto(page, 100, 200);
  await page.dragAndDrop('.tile[data-key="c:h1"]', '#stage', { targetPosition: { x: 100 * await page.evaluate(() => zoom), y: 200 * await page.evaluate(() => zoom) } });
  const lista = await els(page);
  assert.equal(lista.length, antes + 1);
  const h1 = lista.at(-1);
  assert.ok(Math.abs(h1.x + h1.w / 2 - 100) <= 3 && Math.abs(h1.y + h1.h / 2 - 200) <= 3, `${JSON.stringify(h1)} alvo ${JSON.stringify(alvo)}`);
});

caso('clique seleciona, Shift+clique soma, retângulo seleciona em área, Esc limpa', async ({ page }) => {
  const a = await adicionar(page, 'c:btn'), b = await adicionar(page, 'c:h1');
  await page.evaluate(([a, b]) => { byId(a).x = 40; byId(a).y = 100; byId(b).x = 40; byId(b).y = 300; render(); }, [a, b]);
  const ra = await retanguloDe(page, a), rb = await retanguloDe(page, b);
  await page.mouse.click(ra.cx, ra.cy);
  assert.deepEqual(await selecionados(page), [a]);
  await page.keyboard.down('Shift'); await page.mouse.click(rb.cx, rb.cy); await page.keyboard.up('Shift');
  assert.deepEqual((await selecionados(page)).sort(), [a, b].sort());
  await page.keyboard.press('Escape');
  assert.deepEqual(await selecionados(page), []);
  const topo = await doProjeto(page, 5, 60), baixo = await doProjeto(page, 380, 400);
  await page.mouse.move(topo.x, topo.y); await page.mouse.down(); await page.mouse.move(baixo.x, baixo.y, { steps: 6 }); await page.mouse.up();
  assert.deepEqual((await selecionados(page)).sort(), [a, b].sort());
});

caso('mover arrastando, setas (1px / Shift 10px) e desfazer/refazer', async ({ page }) => {
  const a = await adicionar(page, 'c:btn');
  const antes = (await els(page))[0], r = await retanguloDe(page, a);
  await page.mouse.move(r.cx, r.cy); await page.mouse.down(); await page.mouse.move(r.cx + 60, r.cy + 40, { steps: 6 }); await page.mouse.up();
  const dep = (await els(page))[0];
  assert.ok(dep.x > antes.x + 20 && dep.y > antes.y + 10, `${antes.x},${antes.y} -> ${dep.x},${dep.y}`);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('Shift+ArrowDown');
  const set = (await els(page))[0];
  assert.equal(set.x, dep.x + 1); assert.equal(set.y, dep.y + 10);
  await page.waitForTimeout(450);
  await page.keyboard.press('Control+z');
  assert.deepEqual([(await els(page))[0].x, (await els(page))[0].y], [dep.x, dep.y]);
  await page.keyboard.press('Control+Shift+z');
  assert.equal((await els(page))[0].x, set.x);
});

caso('redimensionar pelas alças (Shift mantém a proporção) e girar', async ({ page }) => {
  const a = await adicionar(page, 'shape:rect');
  await page.evaluate(id => { Object.assign(byId(id), { x: 100, y: 100, w: 200, h: 100 }); render(); }, a);
  const h = await page.locator('#overlay .hd[data-dir="se"]').boundingBox();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
  await page.mouse.move(h.x + 60, h.y + 10, { steps: 5 }); await page.mouse.up();
  const e1 = (await els(page))[0];
  assert.ok(e1.w > 200 && e1.h >= 100, JSON.stringify(e1));
  await page.evaluate(id => { Object.assign(byId(id), { x: 100, y: 100, w: 200, h: 100 }); render(); }, a);
  const h2 = await page.locator('#overlay .hd[data-dir="se"]').boundingBox();
  await page.mouse.move(h2.x + h2.width / 2, h2.y + h2.height / 2); await page.mouse.down();
  await page.keyboard.down('Shift');
  await page.mouse.move(h2.x + 80, h2.y + 5, { steps: 5 }); await page.mouse.up(); await page.keyboard.up('Shift');
  const e2 = (await els(page))[0];
  assert.ok(Math.abs(e2.w / e2.h - 2) < 0.05, `proporção ${e2.w}/${e2.h}`);
  const rot = await page.locator('#overlay .hd.rot').boundingBox(), c = await retanguloDe(page, a);
  await page.mouse.move(rot.x + rot.width / 2, rot.y + rot.height / 2); await page.mouse.down();
  await page.mouse.move(c.cx + 150, c.cy, { steps: 8 }); await page.mouse.up();
  assert.ok(Math.abs((await els(page))[0].rot) > 20);
});

caso('guias inteligentes: encosta (snap) na borda de outro elemento', async ({ page }) => {
  const a = await adicionar(page, 'shape:rect'), b = await adicionar(page, 'shape:ellipse');
  await page.evaluate(([a, b]) => { Object.assign(byId(a), { x: 20, y: 100, w: 100, h: 100 }); Object.assign(byId(b), { x: 250, y: 300, w: 50, h: 50 }); render(); }, [a, b]);
  await page.evaluate(b => { sel = [b]; afterSel(); }, b);
  const r = await retanguloDe(page, b), z = await page.evaluate(() => zoom);
  // solta a 3px da borda esquerda de A (x=20): deve encaixar exatamente em 20
  await page.mouse.move(r.cx, r.cy); await page.mouse.down();
  await page.mouse.move(r.cx + (23 - 250) * z, r.cy, { steps: 8 }); await page.mouse.up();
  assert.equal((await els(page)).find(e => e.id === b).x, 20);
});

caso('alinhar e distribuir', async ({ page }) => {
  const ids = [];
  for (let i = 0; i < 3; i++) ids.push(await adicionar(page, 'shape:rect'));
  const posicoes = () => page.evaluate(ids => { [[10, 100], [120, 300], [300, 50]].forEach(([x, y], i) => Object.assign(byId(ids[i]), { x, y, w: 40, h: 40 })); sel = ids; render(); }, ids);
  await posicoes();
  await page.click('#right [data-act="al-l"]');
  assert.deepEqual((await els(page)).map(e => e.x), [10, 10, 10]);
  await posicoes();
  await page.click('#right [data-act="dist-h"]');
  const xs = (await els(page)).map(e => e.x).sort((p, q) => p - q);
  assert.equal(xs[1] - xs[0], xs[2] - xs[1]);
  await page.evaluate(id => { sel = [id]; afterSel(); }, ids[0]);
  await page.click('#right [data-act="al-c"]');
  const largura = await page.evaluate(() => scr().w);
  assert.equal((await els(page))[0].x, Math.round((largura - 40) / 2));
});

caso('duplicar, copiar/colar entre telas, ordem e excluir', async ({ page }) => {
  await adicionar(page, 'c:btn');
  await page.keyboard.press('Control+d');
  assert.equal((await els(page)).length, 2);
  await page.keyboard.press('Control+c');
  await page.click('#tabs [data-tab="screens"]'); await page.click('[data-sa="new"]');
  assert.equal((await els(page)).length, 0);
  await page.keyboard.press('Control+v');
  assert.equal((await els(page)).length, 1);
  await page.keyboard.press('Delete');
  assert.equal((await els(page)).length, 0);
  await page.keyboard.press('Control+z');
  assert.equal((await els(page)).length, 1);
  const b = await adicionar(page, 'c:h1');
  await page.click('#right [data-act="back"]');
  assert.equal((await els(page))[0].id, b);
  await page.click('#right [data-act="front"]');
  assert.equal((await els(page)).at(-1).id, b);
});

caso('camadas: renomear, ocultar, bloquear, subir/descer e arrastar para reordenar', async ({ page }) => {
  const a = await adicionar(page, 'c:btn'), b = await adicionar(page, 'c:h1'), c = await adicionar(page, 'c:p');
  await page.click('#tabs [data-tab="layers"]');
  page.once('dialog', d => d.accept('Meu botão'));
  await page.dblclick(`.layer[data-lid="${a}"] .ln`);
  assert.equal((await els(page)).find(e => e.id === a).name, 'Meu botão');
  await page.click(`.layer[data-lid="${a}"] [data-la="hide"]`);
  assert.equal((await els(page)).find(e => e.id === a).hidden, true);
  assert.equal(await page.locator(`#els [data-id="${a}"]`).count(), 0);
  await page.click(`.layer[data-lid="${b}"] [data-la="lock"]`);
  assert.equal((await els(page)).find(e => e.id === b).locked, true);
  await page.click(`.layer[data-lid="${c}"] [data-la="down"]`);
  assert.deepEqual((await els(page)).map(e => e.id), [a, c, b]);
  // arrastar a camada A (a de baixo) para cima da B (a do topo): A passa a ficar na frente
  await page.dragAndDrop(`.layer[data-lid="${a}"]`, `.layer[data-lid="${b}"]`);
  assert.equal((await els(page)).at(-1).id, a);
});

caso('histórico guarda pelo menos 100 passos', async ({ page }) => {
  await adicionar(page, 'c:btn');
  await page.evaluate(() => { for (let i = 1; i <= 120; i++) { byId(sel[0]).x = i; commit(); } });
  await page.evaluate(() => { for (let i = 0; i < 100; i++) undo(); });
  assert.equal((await els(page))[0].x, 20);
});
