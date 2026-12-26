import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFile } from 'node:child_process';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const cli = path.resolve(aqui, '../cli/importella.js');
const roda = args => new Promise(ok => execFile('node', [cli, ...args], { timeout: 90000 }, (e, stdout, stderr) => ok({ code: e ? e.code : 0, stdout, stderr })));

test('gera um .json de captura por tela do site de exemplo', async () => {
  const saida = fs.mkdtempSync(path.join(os.tmpdir(), 'imp-'));
  const r = await roda([path.join(aqui, 'fixtures/site'), '--saida', saida]);
  assert.equal(r.code, 0, r.stderr);
  const arqs = fs.readdirSync(saida).sort();
  assert.deepEqual(arqs, ['contato.json', 'inicio.json', 'sobre.json']);
  for (const a of arqs) assert.equal(JSON.parse(fs.readFileSync(path.join(saida, a), 'utf8')).editorTelasCaptura, 1);
});

test('pasta que não sabe subir sai com código 1 e mensagem clara', async () => {
  const r = await roda([path.join(aqui, 'fixtures/vazia'), '--saida', os.tmpdir()]);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /Não sei subir/);
});

test('link remoto sem --confio é recusado', async () => {
  const r = await roda(['https://github.com/x/y']);
  assert.equal(r.code, 1);
  assert.match(r.stderr, /--confio/);
});

const portfolio = path.join(aqui, 'fixtures/portfolio');

test('textos: grava textos.json (sem subir o app com --sem-app)', async () => {
  const saida = fs.mkdtempSync(path.join(os.tmpdir(), 'tx-'));
  const r = await roda(['textos', portfolio, '--saida', saida, '--sem-app']);
  assert.equal(r.code, 0, r.stderr);
  const p = JSON.parse(fs.readFileSync(path.join(saida, 'textos.json'), 'utf8'));
  assert.ok(p.itens.some(i => i.original === 'Olá, eu sou a Ana'));
  assert.deepEqual(p.idiomas, ['pt', 'en']);
});

test('textos: avisa texto dinâmico montado por JavaScript', async () => {
  const saida = fs.mkdtempSync(path.join(os.tmpdir(), 'tx-'));
  const r = await roda(['textos', path.join(aqui, 'fixtures/dinamico'), '--saida', saida]);
  assert.equal(r.code, 0, r.stderr);
  const p = JSON.parse(fs.readFileSync(path.join(saida, 'textos.json'), 'utf8'));
  assert.deepEqual(p.dinamicos, ['Carregando agora']);
  assert.match(r.stdout, /Carregando agora/);
});

test('aplicar: gera a cópia do site com o idioma escolhido', async () => {
  const saida = fs.mkdtempSync(path.join(os.tmpdir(), 'tx-')), copia = path.join(saida, 'en');
  await roda(['textos', portfolio, '--saida', saida, '--sem-app']);
  const arq = path.join(saida, 'textos.json'), p = JSON.parse(fs.readFileSync(arq, 'utf8'));
  p.itens.find(i => i.original === 'Ver trabalhos').traducoes.en = 'See work';
  fs.writeFileSync(arq, JSON.stringify(p));
  const r = await roda(['aplicar', arq, '--idioma', 'en', '--saida', copia]);
  assert.equal(r.code, 0, r.stderr);
  assert.match(fs.readFileSync(path.join(copia, 'index.html'), 'utf8'), /<button>See work<\/button>/);
  assert.match(r.stdout, /1 texto/);
});
