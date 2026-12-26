import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { subirApp } from '../cli/servidor.js';
import { capturarRota } from '../cli/capturar.js';

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/site');
let app, browser;
before(async () => { app = await subirApp(site); browser = await chromium.launch(); });
after(async () => { await browser.close(); await app.parar(); });

test('URL boa devolve a captura com elementos', async () => {
  const r = await capturarRota(browser, app.url + 'sobre.html');
  assert.equal(r.ok, true);
  assert.equal(r.captura.editorTelasCaptura, 1);
  assert.ok(r.captura.screen.els.some(e => e.p.text?.includes('Sobre nós')));
});

test('404 devolve ok:false com motivo, sem lançar', async () => {
  const r = await capturarRota(browser, app.url + 'nada.html');
  assert.equal(r.ok, false);
  assert.match(r.motivo, /404/);
});

test('porta fechada devolve ok:false, sem lançar', async () => {
  const r = await capturarRota(browser, 'http://127.0.0.1:1/', { timeoutMs: 3000 });
  assert.equal(r.ok, false);
});

test('imagens do próprio site são embutidas (data:), sem apontar para o servidor local', async () => {
  const r = await capturarRota(browser, app.url + 'imagens.html');
  assert.equal(r.ok, true, r.motivo);
  assert.ok(!JSON.stringify(r.captura.screen).includes(new URL(app.url).host), 'ainda referencia o servidor local');
  const img = r.captura.screen.els.find(e => e.kind === 'image');
  assert.match(img.p.src, /^data:image\/png;base64,/);
});

test('rota que redireciona para outra página é pulada, não gravada como a pedida', async () => {
  const r = await capturarRota(browser, app.url + 'redireciona.html');
  assert.equal(r.ok, false);
  assert.match(r.motivo, /redirecion/);
});

test('imagem dentro de SVG é embutida; a que não baixa fica com o endereço e vai para falhas', async () => {
  const r = await capturarRota(browser, app.url + 'svg.html');
  assert.equal(r.ok, true, r.motivo);
  const svg = r.captura.screen.els.find(e => e.kind === 'svg' && e.p.svg.includes('<image'));
  assert.match(svg.p.svg, /href="data:image\/png;base64,/);
  const img = r.captura.screen.els.find(e => e.kind === 'image');
  assert.ok(img.p.src.endsWith('/sumiu.png'), 'não some: o Ingamen Studio ainda pode buscar pelo caminho');
  assert.equal(r.captura.falhas.length, 1); assert.match(r.captura.falhas[0], /sumiu\.png \(HTTP 404\)/);
});

test('a captura do CLI traz o href dos links', async () => {
  const r = await capturarRota(browser, app.url + 'index.html');
  assert.ok(r.captura.screen.els.some(e => e.p.href === 'sobre.html'));
});
