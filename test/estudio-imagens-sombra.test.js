import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { abrirEstudio } from './helpers/estudio.js';

// 1x1 px PNG
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==', 'base64');

test('imagens: avisa as que não vieram e busca na pasta do repositório pelo caminho', async () => {
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'repo-'));
  fs.mkdirSync(path.join(pasta, 'web/assets/sky'), { recursive: true }); fs.mkdirSync(path.join(pasta, 'outra'));
  fs.writeFileSync(path.join(pasta, 'web/assets/sky/rock.png'), PNG);
  fs.writeFileSync(path.join(pasta, 'outra/rock.png'), Buffer.from('nao e esta'));
  fs.writeFileSync(path.join(pasta, 'web/logo.png'), PNG);
  const { browser, page, erros } = await abrirEstudio();
  try {
    await page.evaluate(() => importCapture({ editorTelasCaptura: 1, screen: { name: 'X', w: 400, h: 300, els: [
      { kind: 'svg', x: 0, y: 0, w: 400, h: 300, p: { svg: '<svg viewBox="0 0 10 10"><image href="file:///C:/dev/app/web/assets/sky/rock.png" width="10" height="10"/></svg>' } },
      { kind: 'image', x: 10, y: 10, w: 20, h: 20, p: { src: 'assets/logo.png' } },
      { kind: 'image', x: 10, y: 40, w: 20, h: 20, p: { src: 'https://exemplo.com/a.png' } },
      { kind: 'box', x: 0, y: 0, w: 50, h: 50, p: { fill: { type: 'raw', css: 'url("http://localhost:8080/web/logo.png") center / cover' } } }] } }));
    assert.deepEqual((await page.evaluate(() => imagensFaltando())).sort(),
      ['assets/logo.png', 'file:///C:/dev/app/web/assets/sky/rock.png', 'http://localhost:8080/web/logo.png'].sort(), 'https de fora não conta');
    await page.waitForSelector('#mbox .falta', { timeout: 12000 });   // a conferência das imagens de fora espera a rede
    assert.match(await page.innerText('#mbox'), /3 imagens ficaram no projeto original/);
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#mbox [data-act=imgpasta]')]);
    await fc.setFiles(pasta);
    await page.waitForFunction(() => !imagensFaltando().length);
    const r = await page.evaluate(() => scr().els.map(e => e.p.svg || e.p.src || e.p.fill.css));
    assert.ok(r[0].includes('href="data:image/png;base64,iVBOR'), 'o rock.png certo (mesmo caminho), não o da outra pasta');
    assert.match(r[1], /^data:image\/png/); assert.match(r[3], /url\("data:image\/png/);
    assert.equal(r[2], 'https://exemplo.com/a.png');
    // a pasta fica lembrada: a próxima importação já vem com as imagens
    await page.evaluate(() => importCapture({ editorTelasCaptura: 1, screen: { name: 'Y', w: 100, h: 100, els: [{ kind: 'image', x: 0, y: 0, w: 10, h: 10, p: { src: '../web/logo.png' } }] } }));
    await page.waitForFunction(() => !imagensFaltando().length);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); fs.rmSync(pasta, { recursive: true, force: true }); }
});

test('sombra: camadas graduais, atalhos de direção e captura exata', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    const r = await page.evaluate(() => {
      addAt('c:card', 100, 100); const el = byId(sel[0]);
      el.p.shadow = { ...el.p.shadow, on: true, x: 0, y: 16, blur: 40, spread: 0, a: .2, soft: 4 }; render();
      const css4 = efeitosDecl(el.p).find(d => d.startsWith('box-shadow'));
      el.p.shadow.soft = 1; const css1 = efeitosDecl(el.p).find(d => d.startsWith('box-shadow'));
      renderInspector(); document.querySelector('[data-act=sombra][data-s=baixo]').click();
      const baixo = { ...byId(el.id).p.shadow };
      const cap = capturaParaTela({ screen: { name: 'c', w: 10, h: 10, els: [{ kind: 'box', x: 0, y: 0, w: 5, h: 5, p: { shadow: { on: true, x: 0, y: 4, blur: 8, spread: 0, c: '#000000', a: .3 } } }] } });
      return { css4, css1, baixo, capSoft: cap.els[0].p.shadow.soft, novo: BASE.shadow.soft };
    });
    assert.equal(r.css4.split('rgba').length - 1, 4, '4 camadas');
    assert.match(r.css4, /0px 2px 5px 0px .*0px 16px 40px 0px/, 'do deslocamento pequeno ao escolhido');
    assert.equal(r.css1, 'box-shadow: 0px 16px 40px 0px rgba(0, 0, 0, 0.2)', '1 camada = a sombra de antes');
    assert.ok(r.baixo.y > 0 && r.baixo.spread < 0 && r.baixo.x === 0, 'Embaixo: desce sem vazar dos lados');
    assert.equal(r.capSoft, 1, 'sombra de captura continua exata');
    assert.ok(r.novo > 1, 'elementos novos já vêm com sombra suave');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});
