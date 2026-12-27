import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { URL_ESTUDIO } from './helpers/estudio.js';

// Celular (390x844, toque): a área de desenho ocupa a largura, os painéis viram gavetas, alvos >= 40px e os gestos funcionam
test('estúdio no celular: gavetas, alvos de toque, mover, arrastar a vista, pinça e toque duplo', async () => {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage(); const erros = [];
    page.on('pageerror', e => erros.push(e.message));
    await page.goto(URL_ESTUDIO); await page.evaluate(() => localStorage.clear()); await page.reload();
    await page.waitForSelector('body[data-pronto]');

    const lay = await page.evaluate(() => ({ vp: vp.clientWidth, left: getComputedStyle($('#left')).display, right: getComputedStyle($('#right')).display, rola: document.documentElement.scrollWidth }));
    assert.equal(lay.vp, 390, 'a área de desenho ocupa a largura toda');
    assert.equal(lay.left, 'none'); assert.equal(lay.right, 'none'); assert.equal(lay.rola, 390, 'a página não rola para o lado');

    await page.tap('[data-abre=left]');
    assert.equal(await page.getAttribute('[data-abre=left]', 'aria-expanded'), 'true');
    assert.ok(await page.isVisible('#left'));
    const pequenos = await page.evaluate(() => [...document.querySelectorAll('#top button,#top input,#top select,#barra button,#left button,#left .tile')]
      .filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 40; }).map(e => e.outerHTML.slice(0, 60)));
    assert.deepEqual(pequenos, [], 'alvos de toque com pelo menos 40px');
    await page.tap('#pane-comp .tile >> nth=0');   // pôr um elemento fecha a gaveta
    assert.equal(await page.evaluate(() => document.body.dataset.gaveta), undefined);
    await page.tap('[data-abre=right]'); assert.ok(await page.isVisible('#right'));
    await page.tap('[data-abre=right]'); assert.ok(!(await page.isVisible('#right')));

    const cdp = await ctx.newCDPSession(page);
    const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((q, i) => ({ x: q[0], y: q[1], id: i })) });
    const arrasta = async (de, para, n = 8) => {
      await T('touchStart', de);
      for (let k = 1; k <= n; k++) await T('touchMove', de.map((q, i) => [q[0] + (para[i][0] - q[0]) * k / n, q[1] + (para[i][1] - q[1]) * k / n]));
      await T('touchEnd', []);
    };
    await page.evaluate(() => { scr().els.length = 0; sel = []; const S = scr(); addAt('c:h1', S.w / 2, S.h / 2); commit(); render(); });
    const centro = () => page.evaluate(() => { const n = $('#els .el').getBoundingClientRect(); return [n.left + n.width / 2, n.top + n.height / 2]; });

    const x0 = await page.evaluate(() => scr().els[0].x), c = await centro();
    await arrasta([c], [[c[0] + 40, c[1] + 30]]);
    assert.ok(await page.evaluate(() => scr().els[0].x) - x0 > 20, 'um dedo sobre o elemento já selecionado move o elemento');

    // página importada é cheia de elementos: arrastar por cima de um que não está selecionado rola a vista
    await page.evaluate(() => { sel = []; afterSel(); setZoom(2); });
    const solto = await page.evaluate(() => ({ x: scr().els[0].x, y: scr().els[0].y })), ini = await page.evaluate(() => { const n = $('#els .el').getBoundingClientRect(), v = vp.getBoundingClientRect(); vp.scrollLeft += n.left + n.width / 2 - v.left - 195; vp.scrollTop += n.top + n.height / 2 - v.top - 300; return [vp.scrollLeft, vp.scrollTop]; });
    const m = await centro();
    await arrasta([m], [[m[0], m[1] - 60]]);
    assert.deepEqual(await page.evaluate(() => ({ x: scr().els[0].x, y: scr().els[0].y })), solto, 'o elemento não sai do lugar');
    const fim = await page.evaluate(() => [vp.scrollTop, vp.scrollHeight - vp.clientHeight, zoom]);
    assert.ok(fim[0] - ini[1] > 30, `a vista rola: ${JSON.stringify({ ini, fim, m })}`); assert.equal(await page.evaluate(() => sel.length), 0);
    const q = await centro(); await T('touchStart', [q]); await T('touchEnd', []);
    assert.equal(await page.evaluate(() => sel[0] === scr().els[0].id), true, 'um toque seleciona');
    await page.waitForTimeout(450);   // passa o tempo do toque duplo

    await page.evaluate(() => setZoom(2));
    await arrasta([[60, 150]], [[20, 110]]);
    const rol = await page.evaluate(() => [vp.scrollLeft, vp.scrollTop]);
    assert.ok(rol[0] > 20 && rol[1] > 20, 'um dedo no vazio move a vista');

    await page.evaluate(() => setZoom(1));
    await arrasta([[150, 400], [240, 400]], [[110, 400], [280, 400]]);
    assert.ok(await page.evaluate(() => zoom) > 1.5, 'dois dedos afastando aumentam o zoom');

    await page.evaluate(() => fitZoom());
    const t = await centro();
    await T('touchStart', [t]); await T('touchEnd', []); await T('touchStart', [t]); await T('touchEnd', []);
    await page.waitForSelector('#els .t[contenteditable=true]', { timeout: 2000 });   // toque duplo no texto edita

    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('estúdio no computador: três colunas e sem botões de gaveta', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 1000 } });
    await page.goto(URL_ESTUDIO); await page.waitForSelector('body[data-pronto]');
    assert.ok(await page.isVisible('#left')); assert.ok(await page.isVisible('#right'));
    assert.ok(!(await page.isVisible('[data-abre=left]')));
    assert.equal(await page.evaluate(() => getComputedStyle($('#vpIn')).paddingLeft), '70px');
  } finally { await browser.close(); }
});
