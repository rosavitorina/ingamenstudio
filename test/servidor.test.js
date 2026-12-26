import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { subirApp } from '../cli/servidor.js';

const fx = n => path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'fixtures', n);

test('site estático sobe, responde e para', async () => {
  const app = await subirApp(fx('site'));
  const txt = await (await fetch(app.url)).text();
  assert.match(txt, /Início/);
  await app.parar();
  await assert.rejects(fetch(app.url));
});

test('app com script start sobe via PORT', async () => {
  const app = await subirApp(fx('app-npm'), { timeoutMs: 30000 });
  try { assert.match(await (await fetch(app.url)).text(), /App npm/); }
  finally { await app.parar(); }
});

test('pasta sem nada para subir lança "Não sei subir"', async () => {
  await assert.rejects(subirApp(fx('vazia')), /Não sei subir/);
});

test('app que nunca abre a porta estoura o tempo limite', async () => {
  await assert.rejects(subirApp(fx('app-morta'), { timeoutMs: 800 }), /não respondeu/);
});

test('URL com % malformado responde 400 e não derruba o servidor', async () => {
  const app = await subirApp(fx('site'));
  try {
    const { default: http } = await import('node:http');
    const status = await new Promise((ok, no) => http.get(app.url + '%E0%A4%A.png', r => { r.resume(); ok(r.statusCode); }).on('error', no));
    assert.equal(status, 400);
    assert.match(await (await fetch(app.url)).text(), /Início/);
  } finally { await app.parar(); }
});

test('app que escuta só em localhost também é detectado', async () => {
  const app = await subirApp(fx('app-localhost'), { timeoutMs: 15000 });
  try { assert.match(await (await fetch(app.url)).text(), /App localhost/); }
  finally { await app.parar(); }
});
