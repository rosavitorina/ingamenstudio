import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolverFonte } from '../cli/fonte.js';

const site = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures/site');

test('pasta existente devolve caminho absoluto e remoto:false', async () => {
  const r = await resolverFonte(site, { confio: false });
  assert.equal(r.dir, site);
  assert.equal(r.remoto, false);
});

test('caminho inexistente lança "não encontrei"', async () => {
  await assert.rejects(resolverFonte(path.join(site, 'nao-existe'), { confio: false }), /não encontrei/);
});

test('link sem --confio é recusado sem chamar git', async () => {
  let chamou = false;
  await assert.rejects(
    resolverFonte('https://github.com/x/y', { confio: false }, { exec: async () => { chamou = true; } }),
    /--confio/);
  assert.equal(chamou, false);
});

test('link com --confio clona raso em pasta temporária', async () => {
  let args;
  const r = await resolverFonte('https://github.com/x/y.git', { confio: true }, { exec: async a => { args = a; } });
  assert.deepEqual(args.slice(0, 3), ['git', 'clone', '--depth=1']);
  assert.equal(args.at(-2), 'https://github.com/x/y.git');
  assert.equal(args.at(-1), r.dir);
  assert.equal(r.remoto, true);
});

test('erro do git não vaza usuário e senha do link', async () => {
  const exec = async () => { throw new Error('git clone https://maria:SEGREDO@host/x.git falhou'); };
  await assert.rejects(resolverFonte('https://maria:SEGREDO@host/x.git', { confio: true }, { exec }), e => !/SEGREDO/.test(e.message) && /host\/x\.git/.test(e.message));
});
