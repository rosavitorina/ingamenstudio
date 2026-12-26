import { test } from 'node:test';
import assert from 'node:assert/strict';
import { textosDinamicos } from '../texto/dinamicos.js';

const itens = [
  { original: 'Olá, eu sou a Ana' }, { original: 'Ver trabalhos' },
  { original: 'Faço <b>identidade visual</b> e ilustração.', misto: true },
];
const el = text => ({ kind: 'text', p: { text } });

test('textos da página que não estão no código são apontados (dinâmicos)', () => {
  const captura = { screen: { els: [el('Olá, eu sou a Ana'), el('VER TRABALHOS'), el('Faço identidade visual e ilustração.'),
    el('Carregando projetos…'), { kind: 'box', p: {} }] } };
  assert.deepEqual(textosDinamicos(itens, captura), ['Carregando projetos…']);
});

test('sem textos dinâmicos devolve lista vazia', () => {
  assert.deepEqual(textosDinamicos(itens, { screen: { els: [el('Ver trabalhos')] } }), []);
});

test('texto renderizado sem letras (ícone, número solto) é ignorado', () => {
  assert.deepEqual(textosDinamicos(itens, { screen: { els: [el('→'), el('2026')] } }), []);
});
