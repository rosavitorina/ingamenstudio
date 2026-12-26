// O que os buscadores leem: robots.txt, sitemap e os dados estruturados da landing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = f => fs.readFileSync(path.join(raiz, f), 'utf8');

test('robots.txt libera tudo e aponta o sitemap', () => {
  const r = ler('robots.txt');
  assert.match(r, /^User-agent: \*$/m);
  assert.doesNotMatch(r, /^Disallow: \/\s*$/m);
  assert.match(r, /^Sitemap: https:\/\/ingamenstudio\.com\.br\/sitemap\.xml$/m);
});

test('toda página do sitemap existe e tem canonical igual ao endereço', () => {
  const urls = [...ler('sitemap.xml').matchAll(/<loc>https:\/\/ingamenstudio\.com\.br\/(.*?)<\/loc>/g)].map(m => m[1]);
  assert.ok(urls.length >= 3);
  for (const u of urls) {
    const html = ler(path.join(u, 'index.html'));
    assert.match(html, new RegExp(`<link rel="canonical" href="https://ingamenstudio\\.com\\.br/${u}">`), u || 'raiz');
  }
});

test('landing diz ao Google que é um editor grátis', () => {
  const html = ler('index.html');
  const dados = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  const app = dados['@graph'].find(n => [n['@type']].flat().includes('WebApplication'));
  assert.ok(app, 'WebApplication');
  assert.equal(app.applicationCategory, 'DesignApplication');
  assert.equal(app.offers.price, '0');
  assert.match(html.match(/<title>(.*?)<\/title>/)[1], /editor de telas/i);
});

test('os dados estruturados declaram o nome do site e do programa, com as outras grafias', () => {
  const dados = JSON.parse(ler('index.html').match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  for (const tipo of ['WebSite', 'SoftwareApplication']) {
    const no = dados['@graph'].find(n => [n['@type']].flat().includes(tipo));
    assert.ok(no, tipo);
    assert.equal(no.name, 'Ingamen Studio');
    assert.deepEqual(no.alternateName, ['Ingamen', 'ingamenstudio']);
  }
});

test('a landing leva à página de alternativa ao Figma, que está no sitemap', () => {
  assert.match(ler('index.html'), /<a href="alternativa-ao-figma\/">/);
  assert.match(ler('sitemap.xml'), /alternativa-ao-figma\//);
  const html = ler('alternativa-ao-figma/index.html');
  assert.match(html, /<h1>[^<]*Figma/);
  assert.match(html, /não tem ligação/, 'avisa que não é da Figma');
});
