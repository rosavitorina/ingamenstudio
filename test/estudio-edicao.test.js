import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio, retanguloDe, els } from './helpers/estudio.js';
import { compararCanvasComExport } from './helpers/fidelidade.js';

const caso = (nome, fn) => test(nome, async () => {
  const ctx = await abrirEstudio({ largura: 1800, altura: 1100 });
  try { await ctx.page.evaluate(() => { scr().fill = solid('#ffffff'); render(); }); await fn(ctx); assert.deepEqual(ctx.erros, []); } finally { await ctx.browser.close(); }
});

// Cria um elemento já na posição, tamanho e cor desejados
const criar = (page, chave, x, y, w, h, cor = '#ff0000') => page.evaluate(([chave, x, y, w, h, cor]) => {
  addAt(chave, x + w / 2, y + h / 2); const el = byId(sel[0]);
  Object.assign(el, { x, y, w, h }); el.p.fill = solid(cor); render(); return el.id;
}, [chave, x, y, w, h, cor]);
const selecionar = (page, ...ids) => page.evaluate(ids => { sel = ids; afterSel(); }, ids);
const porId = (page, id) => page.evaluate(id => { const e = byId(id); return e && { x: e.x, y: e.y, w: e.w, h: e.h, rot: e.p.rot || 0, locked: e.locked, cuts: e.p.cuts?.items.length || 0, size: e.p.size }; }, id);
// Cor do pixel (x, y) da tela, lida de uma captura do canvas sem seleção/guias
async function pixel(page, x, y) {
  await page.evaluate(() => { sel = []; $('#midOn').checked = false; setZoom(1); render(); });
  const png = (await page.locator('#stage').screenshot()).toString('base64');
  return page.evaluate(async ([png, x, y]) => {
    const i = new Image(); await new Promise(ok => { i.onload = ok; i.src = 'data:image/png;base64,' + png; });
    const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.drawImage(i, 0, 0);
    return [...g.getImageData(x, y, 1, 1).data.slice(0, 3)];
  }, [png, x, y]);
}
const abrirSecoes = page => page.evaluate(() => document.querySelectorAll('#right details').forEach(d => d.open = true));
const ehVermelho = ([r, g, b]) => r > 200 && g < 60 && b < 60;
const ehBranco = ([r, g, b]) => r > 240 && g > 240 && b > 240;

/* ---------- cadeado ---------- */
caso('cadeado: trava a posição, recolhe a seção, continua selecionável e destranca', async ({ page }) => {
  const a = await criar(page, 'shape:rect', 100, 100, 120, 80);
  await selecionar(page, a);
  const pos = () => page.evaluate(() => { const d = [...document.querySelectorAll('#right details')].find(d => /Posição e tamanho/.test(d.textContent)); return { aberto: d.open, travado: d.querySelector('input[data-k=x]').disabled }; });
  assert.deepEqual(await pos(), { aberto: true, travado: false });

  await page.click('#right [data-act=lock]');
  assert.equal((await porId(page, a)).locked, true);
  assert.deepEqual(await pos(), { aberto: false, travado: true }, 'seção de posição recolhida e travada');

  // arrastar não move, setas não movem, alinhar não move
  let r = await retanguloDe(page, a);
  await page.mouse.move(r.cx, r.cy); await page.mouse.down(); await page.mouse.move(r.cx + 90, r.cy + 60, { steps: 5 }); await page.mouse.up();
  await page.keyboard.press('ArrowRight');
  assert.deepEqual([(await porId(page, a)).x, (await porId(page, a)).y], [100, 100]);

  // clicar no vazio solta a seleção; clicar de novo no trancado seleciona e mostra a seção recolhida
  await page.evaluate(() => { sel = []; afterSel(); });
  r = await retanguloDe(page, a);
  await page.mouse.click(r.cx, r.cy);
  assert.deepEqual(await page.evaluate(() => [...sel]), [a]);
  assert.deepEqual(await pos(), { aberto: false, travado: true });
  assert.equal(await page.locator('.sbox.locked').count(), 1);
  assert.equal(await page.locator('#overlay .hd').count(), 0, 'sem alças de redimensionar');

  await page.keyboard.press('Control+L');   // atalho
  assert.equal((await porId(page, a)).locked, false);
  await page.mouse.move(r.cx, r.cy); await page.mouse.down(); await page.mouse.move(r.cx + 40, r.cy, { steps: 4 }); await page.mouse.up();
  assert.ok((await porId(page, a)).x > 100, 'destrancado volta a mover');
});

/* ---------- recorte ---------- */
caso('subtrair: a forma de cima recorta a de baixo (e some, ou fica se pedir)', async ({ page }) => {
  const a = await criar(page, 'shape:rect', 50, 50, 200, 200, '#ff0000');
  const b = await criar(page, 'shape:ellipse', 150, 150, 200, 200, '#0000ff');
  await selecionar(page, a, b);
  await page.click('#right [data-act=subtract]');
  assert.equal(await page.evaluate(id => !!byId(id), b), false, 'a forma de cima foi consumida');
  assert.equal((await porId(page, a)).cuts, 1);
  assert.ok(ehVermelho(await pixel(page, 80, 80)), 'parte fora do recorte continua');
  assert.ok(ehBranco(await pixel(page, 245, 245)), 'parte dentro do círculo some (aqui vê-se o fundo)');

  await page.click('#tabs [data-tab=layers]');
  await selecionar(page, a);
  await abrirSecoes(page); await page.click('#right [data-act=uncut]');
  assert.equal((await porId(page, a)).cuts, 0);
  assert.ok(ehVermelho(await pixel(page, 245, 245)), 'remover recortes devolve a forma inteira');
});

caso('subtrair mantendo a forma de cima, com elemento girado', async ({ page }) => {
  const a = await criar(page, 'shape:rect', 50, 50, 240, 120, '#ff0000');
  await page.evaluate(id => { byId(id).p.rot = 90; render(); }, a);   // vira 120 x 240 em pé, centrada em (170,110)
  const b = await criar(page, 'shape:rect', 110, 40, 120, 80, '#00ff00');
  await selecionar(page, a, b);
  await page.click('#right [data-act=subtractkeep]');
  assert.equal(await page.evaluate(id => !!byId(id), b), true);
  assert.equal((await porId(page, a)).cuts, 1);
  // a retângulo girada ocupa x 110..230, y -10..230; o buraco é o retângulo de cima: x 110..230, y 40..120
  await page.evaluate(id => { byId(id).hidden = true; render(); }, b);
  assert.ok(ehBranco(await pixel(page, 170, 80)), 'buraco no meio');
  assert.ok(ehVermelho(await pixel(page, 170, 180)), 'abaixo do buraco continua');
  assert.ok(ehVermelho(await pixel(page, 170, 20)), 'acima do buraco continua');
});

caso('apagar área: arrastar um retângulo sobre a forma selecionada tira só aquele pedaço', async ({ page }) => {
  const a = await criar(page, 'shape:rect', 20, 100, 150, 150, '#ff0000');
  await selecionar(page, a);
  await abrirSecoes(page); await page.click('#right [data-act=cutr]');
  assert.equal(await page.evaluate(() => cutTool), 'r');
  const p0 = await page.evaluate(() => { const r = stage.getBoundingClientRect(); return { x: r.left, y: r.top, z: zoom }; });
  const at = (x, y) => [p0.x + x * p0.z, p0.y + y * p0.z];
  await page.mouse.move(...at(95, 175)); await page.mouse.down(); await page.mouse.move(...at(230, 300), { steps: 6 }); await page.mouse.up();
  assert.equal(await page.evaluate(() => cutTool), null);
  assert.equal((await porId(page, a)).cuts, 1);
  assert.ok(ehBranco(await pixel(page, 130, 220)), 'área apagada');
  assert.ok(ehVermelho(await pixel(page, 50, 130)), 'resto intacto');
  assert.ok(ehVermelho(await pixel(page, 150, 120)), 'resto intacto (canto)');
  // redimensionar mantém o recorte proporcional
  await page.evaluate(id => { const e = byId(id); e.w = 300; e.h = 300; render(); }, a);
  assert.ok(ehBranco(await pixel(page, 250, 330)), 'o buraco escalou junto');
  assert.ok(ehVermelho(await pixel(page, 60, 140)));
});

caso('o HTML exportado fica idêntico ao canvas com recortes e elementos girados', async ({ page }) => {
  const a = await criar(page, 'shape:star', 40, 60, 220, 220, '#ff0000');
  const b = await criar(page, 'shape:ellipse', 120, 120, 140, 140, '#0000ff');
  await page.evaluate(id => { byId(id).p.rot = 30; render(); }, a);
  await selecionar(page, a, b); await page.click('#right [data-act=subtract]');
  await selecionar(page, a); await abrirSecoes(page); await page.click('#right [data-act=cutr]');
  const p0 = await page.evaluate(() => { const r = stage.getBoundingClientRect(); return { x: r.left, y: r.top, z: zoom }; });
  await page.mouse.move(p0.x + 20 * p0.z, p0.y + 40 * p0.z); await page.mouse.down(); await page.mouse.move(p0.x + 150 * p0.z, p0.y + 100 * p0.z, { steps: 5 }); await page.mouse.up();
  assert.equal((await porId(page, a)).cuts, 2);
  const id = await page.evaluate(() => cur);
  const r = await compararCanvasComExport(page, id);
  assert.ok(r.pct < 1, `canvas e HTML exportado diferem em ${r.pct.toFixed(2)}% dos pixels`);
  assert.match(await page.evaluate(id => exportHTML(id), id), /mask: url\("data:image\/svg\+xml/);
});

/* ---------- escalar e girar vários juntos ---------- */
caso('seleção múltipla: arrastar a alça escala tudo junto (posições, tamanhos e texto)', async ({ page }) => {
  const a = await criar(page, 'shape:rect', 50, 50, 100, 100), b = await criar(page, 'shape:rect', 200, 50, 100, 100);
  const t = await page.evaluate(() => { addAt('c:h1', 175, 200); const e = byId(sel[0]); Object.assign(e, { x: 50, y: 170, w: 250, h: 40 }); e.p.size = 20; render(); return e.id; });
  await selecionar(page, a, b, t);   // caixa da seleção: 50..300 x 50..210 (250 x 160)
  const h = await page.locator('#overlay .gbox .hd[data-dir=se]').boundingBox(), z = await page.evaluate(() => zoom);
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + 250 * z, h.y + h.height / 2 + 160 * z, { steps: 8 }); await page.mouse.up();   // 2x
  const [A, B, T] = [await porId(page, a), await porId(page, b), await porId(page, t)];
  const perto = (v, alvo) => assert.ok(Math.abs(v - alvo) <= 4, `${v} deveria ser ~${alvo}`);
  perto(A.w, 200); perto(A.h, 200); perto(B.x, 350); perto(B.w, 200); perto(T.y, 290); perto(T.w, 500); perto(T.size, 40);
  await page.keyboard.press('Control+z');
  assert.equal((await porId(page, b)).x, 200, 'desfazer volta tudo de uma vez');
});

caso('seleção múltipla: girar pelo Inspetor gira o grupo em volta do centro; trancado fica parado', async ({ page }) => {
  const a = await criar(page, 'shape:rect', 50, 50, 100, 100), b = await criar(page, 'shape:rect', 200, 50, 100, 100), c = await criar(page, 'shape:rect', 10, 400, 30, 30);
  await page.evaluate(id => { byId(id).locked = true; }, c);
  await selecionar(page, a, b, c);
  await page.fill('#gRot', '90'); await page.click('[data-act=grot]');
  const A = await porId(page, a), B = await porId(page, b), C = await porId(page, c);
  assert.deepEqual([A.x, A.y, A.rot], [125, -25, 90]);   // centro (175,100): A estava 75 à esquerda -> fica 75 acima
  assert.deepEqual([B.x, B.y, B.rot], [125, 125, 90]);   // B estava 75 à direita -> fica 75 abaixo
  assert.deepEqual([C.x, C.y, C.rot], [10, 400, 0]);
  await page.fill('#gScale', '50'); await page.click('[data-act=gscale]');
  const B2 = await porId(page, b);
  assert.equal(B2.w, 50); assert.equal(B2.h, 50);
});

/* ---------- estilo padrão ---------- */
caso('estilo padrão de texto: aplica nos existentes, vale para os novos e não toca em botões', async ({ page }) => {
  const abrirEstilo = () => page.evaluate(() => document.querySelectorAll('#right details').forEach(d => d.open = true));
  const t1 = await page.evaluate(() => { addAt('c:h1', 100, 100); return sel[0]; });
  const t2 = await page.evaluate(() => { addAt('c:p', 100, 300); return sel[0]; });
  const btn = await page.evaluate(() => { addAt('c:btn', 100, 500); return sel[0]; });
  const fonte = await page.evaluate(() => Object.keys(FONTS).find(f => f !== byId(sel[0]).p.font));
  await page.evaluate(([id, f]) => { const e = byId(id); e.p.font = f; e.p.color = '#123456'; e.p.size = 99; render(); }, [t1, fonte]);
  await selecionar(page, t1); await abrirEstilo();
  await page.click('#right [data-act=esttela]');
  const ler = id => page.evaluate(id => { const e = byId(id); return { font: e.p.font, color: e.p.color, size: e.p.size }; }, id);
  const T2 = await ler(t2);
  assert.equal(T2.font, fonte); assert.equal(T2.color, '#123456'); assert.notEqual(T2.size, 99, 'tamanho não estava marcado');
  assert.notEqual((await ler(btn)).color, '#123456', 'botão mantém o visual');
  assert.equal(await page.evaluate(() => project.styles.text.grupos.join()), 'fonte,cor');

  const novo = await page.evaluate(() => { addAt('c:label', 100, 700); return sel[0]; });
  assert.deepEqual([(await ler(novo)).font, (await ler(novo)).color], [fonte, '#123456']);
  const novoBtn = await page.evaluate(() => { addAt('c:btn2', 100, 800); return sel[0]; });
  assert.notEqual((await ler(novoBtn)).color, '#123456');

  await selecionar(page, t1); await abrirEstilo(); await page.click('#right [data-act=estlimpa]');
  const depois = await page.evaluate(() => { addAt('c:label', 100, 900); return byId(sel[0]).p.color; });
  assert.notEqual(depois, '#123456', 'sem padrão, nasce com o visual de fábrica');
});

caso('estilo padrão de forma: aplica em todas as telas do projeto e nas formas novas', async ({ page }) => {
  const f1 = await criar(page, 'shape:rect', 50, 50, 100, 100, '#00aa00');
  await page.evaluate(id => { const e = byId(id); e.p.radius = 24; e.p.borderW = 3; e.p.borderC = '#222222'; render(); }, f1);
  const f2 = await criar(page, 'shape:triangle', 200, 50, 100, 100, '#ff0000');
  await page.evaluate(() => { const s = newScreen('Outra', 390, 844); project.screens.push(s); });
  const f3 = await page.evaluate(() => { const S = project.screens.at(-1), p = cur; cur = S.id; addAt('shape:diamond', 100, 100); const id = sel[0]; byId(id).p.fill = solid('#0000ff'); cur = p; return id; });
  await page.evaluate(id => { sel = [id]; }, f1); await page.evaluate(() => { afterSel(); document.querySelectorAll('#right details').forEach(d => d.open = true); });
  await page.click('#right [data-act=estproj]');
  const f = page.evaluate(([id, outra]) => { const e = project.screens.flatMap(s => s.els).find(x => x.id === id); return { cor: e.p.fill.c1, raio: e.p.radius, borda: e.p.borderW }; }, [f2]);
  assert.deepEqual(await f, { cor: '#00aa00', raio: 24, borda: 3 });
  assert.equal(await page.evaluate(id => project.screens.flatMap(s => s.els).find(x => x.id === id).p.fill.c1, f3), '#00aa00', 'também na outra tela');
  const novo = await page.evaluate(() => { addAt('shape:hexagon', 300, 300); const e = byId(sel[0]); return { cor: e.p.fill.c1, borda: e.p.borderW }; });
  assert.deepEqual(novo, { cor: '#00aa00', borda: 3 });
  await page.keyboard.press('Control+z');   // desfazer o último "novo" não quebra o projeto
  assert.ok(await page.evaluate(() => project.styles.shape.grupos.length > 0));
});

/* ---------- cadeado por seção ---------- */
caso('cadeado por seção: recolhe e trava só aquela seção, e "Trancar tudo" trava todas', async ({ page }) => {
  const a = await criar(page, 'shape:rect', 100, 100, 120, 80, '#ff0000');
  await selecionar(page, a);
  const sec = titulo => page.evaluate(t => { const d = [...document.querySelectorAll('#right details')].find(d => d.querySelector('summary').textContent.replace('🔒 ', '').startsWith(t));
    return d && { aberto: d.open, travado: [...d.querySelectorAll('input,select,textarea')].every(i => i.disabled) && d.querySelectorAll('input,select,textarea').length > 0 }; }, titulo);
  assert.deepEqual(await sec('Preenchimento'), { aberto: true, travado: false });
  await page.click('#right [data-seclock=fill]');
  assert.deepEqual(await sec('Preenchimento'), { aberto: false, travado: true });
  assert.deepEqual(await sec('Sombra'), { aberto: false, travado: false }, 'outras seções não mudam');
  assert.equal((await porId(page, a)).locked, false, 'trancar o preenchimento não tranca a posição');
  assert.deepEqual(await page.evaluate(id => byId(id).lockedSecs, a), ['fill']);

  // "Aplicar a todos" respeita a seção trancada
  const b = await criar(page, 'shape:rect', 250, 100, 60, 60, '#0000ff');
  await page.evaluate(id => { byId(id).p.radius = 30; render(); }, b);
  await selecionar(page, b); await abrirSecoes(page); await page.click('#right [data-act=esttela]');
  assert.equal(await page.evaluate(id => byId(id).p.fill.c1, a), '#ff0000', 'preenchimento trancado não foi sobrescrito');
  assert.equal(await page.evaluate(id => byId(id).p.radius, a), 30, 'o resto foi aplicado');

  // destranca pelo mesmo botão; "Tudo" tranca todas e destranca
  await selecionar(page, a);
  await page.click('#right [data-seclock=fill]');
  assert.deepEqual(await sec('Preenchimento'), { aberto: true, travado: false });
  await page.click('#right [data-act=lockall]');
  const todas = await page.evaluate(() => [...document.querySelectorAll('#right details')].map(d => d.open));
  assert.ok(todas.every(o => !o), 'todas recolhidas');
  assert.equal((await porId(page, a)).locked, true);
  await page.click('#right [data-act=lockall]');
  assert.equal((await porId(page, a)).locked, false);
  assert.deepEqual(await page.evaluate(id => byId(id).lockedSecs, a), []);
});

caso('escala em grupo não mexe em seção trancada (cantos) e Tudo vale para a seleção múltipla', async ({ page }) => {
  const a = await criar(page, 'shape:rounded', 50, 50, 100, 100), b = await criar(page, 'shape:rounded', 200, 50, 100, 100);
  await page.evaluate(ids => { ids.forEach(id => { byId(id).p.radius = 20; }); byId(ids[0]).lockedSecs = ['borda']; }, [a, b]);
  await selecionar(page, a, b);
  await page.fill('#gScale', '200'); await page.click('[data-act=gscale]');
  assert.equal(await page.evaluate(id => byId(id).p.radius, a), 20, 'cantos trancados ficam');
  assert.equal(await page.evaluate(id => byId(id).p.radius, b), 40);
  await page.click('#right [data-act=lockall]');
  assert.equal(await page.evaluate(ids => ids.every(id => byId(id).locked && byId(id).lockedSecs.includes('fill')), [a, b]), true);
});

/* ---------- caixa de seleção segue o que sobrou do recorte ---------- */
const cortar = async (page, id, de, ate) => {   // arrasta a área a apagar (coordenadas do projeto)
  await selecionar(page, id); await abrirSecoes(page); await page.click('#right [data-act=cutr]');
  const p0 = await page.evaluate(() => { const r = stage.getBoundingClientRect(); return { x: r.left, y: r.top, z: zoom }; });
  await page.mouse.move(p0.x + de[0] * p0.z, p0.y + de[1] * p0.z); await page.mouse.down();
  await page.mouse.move(p0.x + ate[0] * p0.z, p0.y + ate[1] * p0.z, { steps: 6 }); await page.mouse.up();
};
const caixaSel = page => page.evaluate(() => { const b = document.querySelector('#overlay .sbox'); return b && { x: parseFloat(b.style.left), y: parseFloat(b.style.top), w: parseFloat(b.style.width), h: parseFloat(b.style.height) }; });
const perto = (v, alvo, tol = 2) => assert.ok(Math.abs(v - alvo) <= tol, `${v} deveria ser ~${alvo}`);

caso('depois de recortar, a caixa de seleção encolhe para a parte visível e as alças mexem só nela', async ({ page }) => {
  const a = await criar(page, 'shape:rect', 100, 100, 200, 200, '#ff0000');
  await cortar(page, a, [200, 50], [340, 350]);   // some a metade da direita
  const c = await caixaSel(page);
  perto(c.x, 100); perto(c.w, 100); perto(c.h, 200);
  const el = await porId(page, a); assert.equal(el.w, 200, 'o elemento em si não mudou de tamanho');

  // arrastar a alça da direita da caixa visível (de 100 para 50 de largura): o que sobrou é que encolhe
  await selecionar(page, a);
  const h = await page.locator('#overlay .hd[data-dir=e]').boundingBox(), z = await page.evaluate(() => zoom);
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 - 50 * z, h.y + h.height / 2, { steps: 6 }); await page.mouse.up();
  const c2 = await caixaSel(page); perto(c2.x, 100); perto(c2.w, 50);
  assert.ok(ehVermelho(await pixel(page, 120, 200)));
  assert.ok(ehBranco(await pixel(page, 170, 200)), 'não sobrou nada além da caixa visível');
});

caso('recortado: clicar na parte cortada não seleciona; X/Y/Largura mostram a parte visível; alinhar usa ela', async ({ page }) => {
  const a = await criar(page, 'shape:rect', 100, 100, 200, 200, '#ff0000');
  await cortar(page, a, [50, 50], [200, 350]);   // some a metade da esquerda: sobra x 200..300
  const c = await caixaSel(page); perto(c.x, 200); perto(c.w, 100);
  await page.evaluate(() => { sel = []; afterSel(); });
  const p0 = await page.evaluate(() => { const r = stage.getBoundingClientRect(); return { x: r.left, y: r.top, z: zoom }; });
  await page.mouse.click(p0.x + 150 * p0.z, p0.y + 200 * p0.z);   // dentro da caixa original, mas na parte cortada
  assert.deepEqual(await page.evaluate(() => [...sel]), [], 'clique na parte cortada não pega o elemento');
  await page.mouse.click(p0.x + 250 * p0.z, p0.y + 200 * p0.z);
  assert.deepEqual(await page.evaluate(() => [...sel]), [a]);

  perto(await page.inputValue('#right input[data-k=x]').then(Number), 200); perto(await page.inputValue('#right input[data-k=w]').then(Number), 100);
  await page.fill('#right input[data-k=x]', '10'); await page.dispatchEvent('#right input[data-k=x]', 'change');
  const c3 = await caixaSel(page); perto(c3.x, 10);
  assert.ok(ehVermelho(await pixel(page, 50, 200)), 'a parte visível foi para x=10');

  await selecionar(page, a); await page.click('#right [data-act=al-r]');   // alinhar à direita da tela (390)
  const c4 = await caixaSel(page); perto(c4.x + c4.w, 390);
  await page.click('#right [data-act=uncut]');
  const c5 = await caixaSel(page); perto(c5.w, 200);
});
