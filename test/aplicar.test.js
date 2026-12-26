import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { criarProjetoTextos, aplicarProjeto } from '../texto/projeto.js';

const fx = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/portfolio');
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'txt-'));
const por = (p, orig) => p.itens.find(i => i.original === orig);
const ler = (d, f = 'index.html') => fs.readFileSync(path.join(d, f), 'utf8');

test('projeto lista os itens e avisa sobre arquivos que a v1 não lê', () => {
  const origem = tmp(); fs.cpSync(fx, origem, { recursive: true });
  fs.writeFileSync(path.join(origem, 'App.jsx'), 'export default () => <h1>Oi</h1>');
  const p = criarProjetoTextos(origem);
  assert.deepEqual(p.idiomas, ['pt', 'en']);
  assert.ok(p.itens.length >= 10);
  assert.ok(p.itens.every(i => i.traducoes.pt === '' && i.revisado === false));
  assert.match(p.avisos.join('\n'), /App\.jsx|1 arquivo/);
});

test('aplica trocas por idioma numa cópia, sem tocar na pasta original', () => {
  const p = criarProjetoTextos(fx), saida = tmp();
  por(p, 'Olá, eu sou a Ana').traducoes.en = 'Hi, I am Ana';
  por(p, 'Ver trabalhos').traducoes.en = 'See work';
  por(p, 'Retrato da Ana').traducoes.en = 'Portrait of "Ana"';
  por(p, 'Sobre mim').traducoes.pt = 'Quem sou';          // outro idioma: não entra
  const r = aplicarProjeto(p, 'en', saida);
  const out = ler(saida);
  assert.match(out, /<h1>Hi, I am Ana<\/h1>/);
  assert.match(out, /<button>See work<\/button>/);
  assert.match(out, /alt="Portrait of &quot;Ana&quot;"/);
  assert.match(out, /<h2>Sobre mim<\/h2>/);
  assert.equal(r.trocados, 3);
  assert.doesNotMatch(ler(fx), /Hi, I am Ana/);
});

test('escapa < e & em texto comum, mas deixa tags em item misto', () => {
  const p = criarProjetoTextos(fx), saida = tmp();
  por(p, 'Ver trabalhos').traducoes.pt = 'A & B <ok>';
  por(p, 'Faço <b>identidade visual</b> e ilustração.').traducoes.pt = 'Faço <b>marca</b>.';
  aplicarProjeto(p, 'pt', saida);
  const out = ler(saida);
  assert.match(out, /<button>A &amp; B &lt;ok&gt;<\/button>/);
  assert.match(out, /<p>Faço <b>marca<\/b>\.<\/p>/);
});

test('código que mudou depois da extração não casa: avisa e não troca', () => {
  const origem = tmp(); fs.cpSync(fx, origem, { recursive: true });
  const p = criarProjetoTextos(origem), saida = tmp();
  por(p, 'Ver trabalhos').traducoes.en = 'See work';
  fs.writeFileSync(path.join(origem, 'index.html'), '<!-- mudou -->' + ler(origem));
  const r = aplicarProjeto(p, 'en', saida);
  assert.equal(r.trocados, 0);
  assert.match(r.avisos.join('\n'), /não casou.*Ver trabalhos|Ver trabalhos.*não casou/);
  assert.match(ler(saida), /<button>Ver trabalhos<\/button>/);
});
