import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { pathToFileURL, fileURLToPath } from 'node:url';
import path from 'node:path';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '..');

test('capturaPagina({baixar:false}) devolve o JSON da captura', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(pathToFileURL(path.join(aqui, 'fixtures/site/index.html')).href);
    await page.addScriptTag({ path: path.join(raiz, 'editor-telas/captura.js') });
    const r = await page.evaluate(() => capturaPagina({ baixar: false }));
    const d = JSON.parse(r);
    assert.equal(d.editorTelasCaptura, 1);
    assert.ok(d.screen.w > 0);
    assert.ok(d.screen.els.some(e => e.kind === 'text' && e.p.text.includes('Início')));
  } finally { await browser.close(); }
});

test('a captura guarda o href cru do link em volta de cada elemento', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent('<body style="margin:0"><a href="x.html"><img src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" width="50" height="50"></a><a href="javascript:void(0)">texto</a><p>sem link</p></body>');
    await page.addScriptTag({ path: path.join(raiz, 'editor-telas/captura.js') });
    const d = JSON.parse(await page.evaluate(() => capturaPagina({ baixar: false })));
    const img = d.screen.els.find(e => e.kind === 'image'), txt = d.screen.els.find(e => e.p.text === 'texto'), sem = d.screen.els.find(e => e.p.text === 'sem link');
    assert.equal(img.p.href, 'x.html');
    assert.equal(txt.p.href, 'javascript:void(0)', 'a captura guarda cru; quem limpa é o Studio');
    assert.equal(sem.p.href, undefined);
  } finally { await browser.close(); }
});

test('a captura guarda o <base href> da página, quando há', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.setContent('<head><base href="https://b.teste/app/"></head><body><a href="sobre">Sobre</a></body>');
    await page.addScriptTag({ path: path.join(raiz, 'editor-telas/captura.js') });
    const d = JSON.parse(await page.evaluate(() => capturaPagina({ baixar: false })));
    assert.equal(d.base, 'https://b.teste/app/');
  } finally { await browser.close(); }
});
