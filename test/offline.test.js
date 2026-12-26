// Abrir offline depois da primeira visita (sw.js) e o atalho (manifest.webmanifest).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { subirServidor } from './helpers/servidor.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const listaDoSw = () => JSON.parse(fs.readFileSync(path.join(raiz, 'sw.js'), 'utf8').match(/const ARQUIVOS = (\[[\s\S]*?\]);/)[1]);

// Visita a landing com rede e espera o service worker terminar de guardar os arquivos.
async function primeiraVisita() {
  const srv = await subirServidor(raiz);
  const browser = await chromium.launch();
  const page = await (await browser.newContext()).newPage();
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  try {
    await page.goto(srv.url + '/');
    // controller só aparece depois de o service worker instalar (guardar tudo) e assumir a página
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 20000 });
  } catch (e) { await browser.close(); await srv.fechar(); throw e; }
  return { srv, browser, page, erros };
}

test('a lista do sw.js bate com os arquivos do repo', () => {
  const noRepo = execFileSync('git', ['ls-files', 'index.html', 'editor-telas', 'texto', 'marca', 'docs/prints', 'manifest.webmanifest'], { cwd: raiz, encoding: 'utf8' })
    .split('\n').filter(a => a && !/\.mjs$|OFL-/.test(a))
    .map(a => a === 'index.html' ? './' : a.replace(/(^|\/)index\.html$/, '$1'));
  assert.deepEqual([...listaDoSw()].sort(), noRepo.sort());
});

test('depois da primeira visita, landing, editor e Textos abrem sem rede', async () => {
  const { srv, browser, page, erros } = await primeiraVisita();
  try {
    await srv.fechar();
    await page.goto(srv.url + '/');
    assert.equal(await page.title(), 'Ingamen Studio · Editor de telas grátis: importe e edite qualquer site');
    assert.ok(await page.$eval('header.palco .logo .nome', el => getComputedStyle(el).fontFamily.includes('Courier Prime Logo')));
    await page.goto(srv.url + '/editor-telas/index.html');   // o link da landing aponta para o index.html
    await page.waitForSelector('body[data-pronto]');
    assert.equal(await page.title(), 'Editor de telas · Ingamen Studio');
    await page.goto(srv.url + '/texto/');
    assert.equal(await page.title(), 'Textos · Ingamen Studio');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); await srv.fechar().catch(() => {}); }
});

test('com rede, a versão nova substitui a guardada', async () => {
  const { srv, browser, page } = await primeiraVisita();
  try {
    srv.trocar['/texto/'] = '<!doctype html><title>versão nova</title>';
    await page.goto(srv.url + '/texto/');
    assert.equal(await page.title(), 'versão nova', 'com rede, mostra o que acabou de ser publicado');
    await srv.fechar();
    await page.goto(srv.url + '/texto/');
    assert.equal(await page.title(), 'versão nova', 'e é essa versão que fica guardada');
  } finally { await browser.close(); await srv.fechar().catch(() => {}); }
});

test('sem rede, um endereço já visitado com "?algo" não faz a página voltar para a cópia antiga', async () => {
  const { srv, browser, page } = await primeiraVisita();
  try {
    await page.goto(srv.url + '/?origem=link');          // guarda uma cópia separada, com a página de agora
    srv.trocar['/'] = '<!doctype html><title>versão nova</title>';
    await page.goto(srv.url + '/');                       // com rede: guarda a versão nova
    await srv.fechar();
    await page.goto(srv.url + '/');
    assert.equal(await page.title(), 'versão nova');
  } finally { await browser.close(); await srv.fechar().catch(() => {}); }
});

test('sem rede, um arquivo que nunca foi guardado falha em vez de travar', async () => {
  const { srv, browser, page } = await primeiraVisita();
  try {
    await srv.fechar();
    const status = await page.evaluate(() => fetch('/cli/importella.js').then(r => r.status, () => 'falhou'));
    assert.equal(status, 'falhou');
  } finally { await browser.close(); await srv.fechar().catch(() => {}); }
});

test('o manifesto descreve o atalho e os ícones existem', () => {
  const m = JSON.parse(fs.readFileSync(path.join(raiz, 'manifest.webmanifest'), 'utf8'));
  assert.equal(m.name, 'Ingamen Studio'); assert.equal(m.start_url, 'editor-telas/'); assert.equal(m.display, 'standalone');
  assert.deepEqual(m.icons.map(i => i.sizes), ['192x192', '512x512', '512x512']);
  assert.ok(m.icons.some(i => i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(fs.statSync(path.join(raiz, i.src)).size > 500, i.src);
  for (const pagina of ['index.html', 'editor-telas/index.html', 'texto/index.html']) assert.match(fs.readFileSync(path.join(raiz, pagina), 'utf8'), /rel="manifest"/, pagina);
});