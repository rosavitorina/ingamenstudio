import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { subirApp } from '../cli/servidor.js';
import { descobrirRotas } from '../cli/rotas.js';

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/site');
let app, browser, page;
before(async () => { app = await subirApp(site); browser = await chromium.launch(); page = await browser.newPage(); });
after(async () => { await browser.close(); await app.parar(); });

test('acha home e links internos, sem externos, mailto, pdf nem duplicatas', async () => {
  const { rotas, cortadas } = await descobrirRotas(app.url, page);
  assert.deepEqual(rotas, [app.url, app.url + 'sobre.html', app.url + 'contato.html', app.url + 'redireciona.html']);
  assert.equal(cortadas, 0);
});

test('max corta e informa quantas ficaram de fora', async () => {
  const { rotas, cortadas } = await descobrirRotas(app.url, page, { max: 2 });
  assert.equal(rotas.length, 2);
  assert.equal(cortadas, 2);
});
