import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { extrairTextos } from '../texto/extrair.js';

const html = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/portfolio/index.html'), 'utf8');
const itens = extrairTextos(html, 'index.html');
const acha = t => itens.find(i => i.original === t);

test('título e descrição da página (com entidade decodificada)', () => {
  assert.equal(acha('Ana Souza — Designer').tipo, 'titulo-pagina');
  assert.equal(acha('Portfólio de design & ilustração.').tipo, 'descricao-pagina');
});

test('títulos, botões, links e alt/aria-label', () => {
  assert.equal(acha('Olá, eu sou a Ana').tipo, 'h1');
  assert.equal(acha('Ver trabalhos').tipo, 'button');
  assert.equal(acha('Sobre').tipo, 'a');
  assert.equal(acha('Retrato da Ana').tipo, 'alt');
  assert.equal(acha('Principal').tipo, 'aria-label');
});

test('parágrafo com tag interna vira um item "misto" com o HTML interno', () => {
  const p = acha('Faço <b>identidade visual</b> e ilustração.');
  assert.equal(p.tipo, 'p');
  assert.equal(p.misto, true);
});

test('texto solto ao lado de elemento em bloco vira item próprio; script e style não contam', () => {
  assert.ok(acha('Texto solto'));
  assert.ok(!itens.some(i => /texto de script|color:red/.test(i.original)));
});

test('cada item traz seção legível, ids únicos e o trecho bruto do código', () => {
  assert.equal(acha('Olá, eu sou a Ana').secao, 'hero');
  assert.equal(acha('Sobre mim').secao, 'sobre');
  assert.equal(acha('Ana Souza — Designer').secao, 'Cabeçalho da página (SEO)');
  assert.equal(new Set(itens.map(i => i.id)).size, itens.length);
  for (const i of itens) assert.equal(html.slice(i.inicio, i.fim), i.bruto);
});

test('símbolos e números sem nenhuma letra não viram item (ex.: "+", "100%")', () => {
  assert.ok(!itens.some(i => i.original === '+' || i.original === '100%'));
});
