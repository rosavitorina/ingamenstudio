// Servidor do "importar por link": validação do link, limite diário e respostas de erro,
// com KV e Browser Run de mentira.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tratarImportar, urlValida, LIMITE, TETO, TENTATIVAS } from '../worker/importar.js';

const DIA = new Date('2026-12-08T12:00:00Z');
const CAPTURA = '{"editorTelasCaptura":1,"screen":{"els":[]}}';   // o mínimo que o servidor aceita como captura
function ambiente({ resposta } = {}) {
  const kv = new Map(), chamadas = [], fechadas = [];
  const ok = () => new Response(JSON.stringify({ success: true, result: { ok: true, json: CAPTURA } }), { headers: { 'cf-browser-session-id': 's1' } });
  return {
    kv, chamadas, fechadas,
    LIMITE: { get: async k => kv.get(k) ?? null, put: async (k, v, o) => { kv.set(k, v); kv.ttl = o.expirationTtl; } },
    BROWSER: { script: async (code, o) => { chamadas.push({ code, o }); return (resposta || ok)(); }, closeSession: async id => { fechadas.push(id); } },
  };
}
const pedir = (env, corpo, { ip = '1.2.3.4', metodo = 'POST', origem } = {}) => tratarImportar(new Request('https://site.exemplo/api/importar', {
  method: metodo, headers: Object.assign({ 'cf-connecting-ip': ip }, origem ? { origin: origem } : {}), body: metodo === 'POST' ? JSON.stringify(corpo) : undefined,
}), env, 'function capturaPagina(){}', null, DIA);

test('link: só páginas públicas por http(s)', () => {
  for (const bom of ['https://react.dev/', 'http://pt.wikipedia.org/wiki/Mahjong', ' https://a.b.co/x?y=1 ']) assert.ok(urlValida(bom), bom);
  for (const ruim of ['', 'react.dev', 'ftp://a.com', 'javascript:alert(1)', 'file:///c:/x', 'http://localhost/', 'http://127.0.0.1/', 'http://192.168.0.1/', 'http://[::1]/',
    'http://2130706433/', 'http://0x7f000001/', 'https://a.com:8080/', 'https://u:p@a.com/', 'http://impressora.local/', 'http://servico.internal/', 'http://localhost./', 'http://servico.internal./', 'https://' + 'a'.repeat(2000) + '.com', null, 42])
    assert.equal(urlValida(ruim), null, String(ruim).slice(0, 40));
});

test('GET diz quantas importações restam hoje', async () => {
  const env = ambiente();
  assert.deepEqual(await (await pedir(env, null, { metodo: 'GET' })).json(), { restantes: LIMITE, limite: LIMITE });
  assert.equal(env.chamadas.length, 0);
});

test('importação que dá certo devolve a captura, desconta um e fecha o navegador', async () => {
  const env = ambiente();
  const r = await pedir(env, { url: 'https://react.dev/', largura: 390 });
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { captura: JSON.parse(CAPTURA), restantes: LIMITE - 1 });
  assert.match(env.chamadas[0].code, /width: 390/); assert.match(env.chamadas[0].code, /"https:\/\/react\.dev\/"/); assert.match(env.chamadas[0].code, /capturaPagina/);
  assert.deepEqual(env.fechadas, ['s1']);
  assert.equal((await (await pedir(env, null, { metodo: 'GET' })).json()).restantes, LIMITE - 1);
  assert.equal(env.kv.ttl, 172800);
  assert.ok(![...env.kv.keys()].some(k => k.includes('1.2.3.4')), 'o IP não fica guardado');
});

test('largura desconhecida vira a de computador', async () => {
  const env = ambiente(); await pedir(env, { url: 'https://react.dev/', largura: 99999 });
  assert.match(env.chamadas[0].code, /width: 1280/);
});

test('depois de 10 no dia, a pessoa é barrada; outra pessoa e outro dia não', async () => {
  const env = ambiente();
  for (let i = 0; i < LIMITE; i++) assert.equal((await pedir(env, { url: 'https://react.dev/' })).status, 200);
  const r = await pedir(env, { url: 'https://react.dev/' });
  assert.equal(r.status, 429); assert.deepEqual(await r.json(), { erro: 'limite', restantes: 0 });
  assert.equal(env.chamadas.length, LIMITE, 'barrada antes de abrir o navegador');
  assert.equal((await pedir(env, { url: 'https://react.dev/' }, { ip: '5.6.7.8' })).status, 200);
  const amanha = await tratarImportar(new Request('https://site.exemplo/api/importar', { headers: { 'cf-connecting-ip': '1.2.3.4' } }), env, '', null, new Date('2026-12-09T00:00:01Z'));
  assert.equal((await amanha.json()).restantes, LIMITE);
});

test('teto geral do dia avisa antes de o Cloudflare cortar', async () => {
  const env = ambiente(); env.kv.set('g:2026-12-08', String(TETO));
  const r = await pedir(env, { url: 'https://react.dev/' });
  assert.equal(r.status, 429); assert.equal((await r.json()).erro, 'cota'); assert.equal(env.chamadas.length, 0);
});

test('falhas não descontam: link ruim, fila, cota, página que não abre, captura grande', async () => {
  const casos = [
    [undefined, { url: 'http://localhost/' }, 400, 'link'],
    [() => new Response('{"success":false,"retryAfter":20}', { status: 429, headers: { 'retry-after': '20' } }), { url: 'https://a.com/' }, 429, 'fila'],
    [() => new Response('{"success":false}', { status: 429 }), { url: 'https://a.com/' }, 429, 'cota'],
    [() => new Response(JSON.stringify({ success: true, result: { ok: false, erro: 'net::ERR_NAME_NOT_RESOLVED' } }), { headers: { 'cf-browser-session-id': 's2' } }), { url: 'https://a.com/' }, 502, 'pagina'],
    [() => new Response('{"error":"x"}', { status: 408 }), { url: 'https://a.com/' }, 504, 'pagina'],
    [() => new Response('{"error":"Script execution failed"}', { status: 422 }), { url: 'https://a.com/' }, 502, 'falha'],
    [() => new Response(JSON.stringify({ success: true, result: { ok: true, json: '{"x":"' + 'a'.repeat(5 * 1024 * 1024) + '"}' } })), { url: 'https://a.com/' }, 413, 'grande'],
  ];
  for (const [resposta, corpo, status, erro] of casos) {
    const env = ambiente({ resposta });
    const r = await pedir(env, corpo), d = await r.json();
    assert.equal(r.status, status, erro); assert.equal(d.erro, erro); assert.equal(d.restantes, LIMITE, erro + ' não desconta');
    if (erro === 'fila') assert.equal(d.espera, 20);
    assert.ok(![...env.kv.keys()].some(k => k.startsWith('p:')), erro + ' não desconta das 10');
    if (erro === 'link') assert.equal(env.kv.size, 0);
    else assert.equal(env.kv.get('g:2026-12-08'), status === 429 ? '0' : '1', status === 429 ? erro + ': o navegador nem abriu, a tentativa volta' : erro + ' conta no teto geral');
  }
});

test('tentativas que falham também têm limite, para ninguém gastar o navegador de graça', async () => {
  const env = ambiente({ resposta: () => new Response('{"error":"x"}', { status: 408 }) });
  for (let i = 0; i < TENTATIVAS; i++) assert.equal((await pedir(env, { url: 'https://lento.com/' })).status, 504);
  const r = await pedir(env, { url: 'https://lento.com/' });
  assert.equal(r.status, 429); assert.equal((await r.json()).erro, 'limite');
  assert.equal(env.chamadas.length, TENTATIVAS, 'barrada antes de abrir o navegador');
  assert.equal(env.kv.get('g:2026-12-08'), String(TENTATIVAS));
});

test('captura adulterada pela página não passa nem desconta', async () => {
  for (const ruim of ['{},"restantes":999,"x":{', '{', '{"editorTelasCaptura":1}', '[1]', 'null']) {
    const env = ambiente({ resposta: () => new Response(JSON.stringify({ success: true, result: { ok: true, json: ruim } }), { headers: { 'cf-browser-session-id': 's3' } }) });
    const r = await pedir(env, { url: 'https://a.com/' });
    assert.equal(r.status, 502, ruim); assert.deepEqual(await r.json(), { erro: 'pagina', restantes: LIMITE });
    assert.deepEqual(env.fechadas, ['s3']);
  }
});

test('o script confere o endereço final e o navegador fecha mesmo quando a resposta quebra', async () => {
  const env = ambiente(); await pedir(env, { url: 'https://react.dev/' });
  assert.match(env.chamadas[0].code, /erro: 'destino'/); assert.match(env.chamadas[0].code, /function hostPublico/);
  const esperas = [], env2 = ambiente({ resposta: () => { const r = new Response('x', { headers: { 'cf-browser-session-id': 's9' } }); r.text = async () => { throw new Error('caiu'); }; return r; } });
  const r = await tratarImportar(new Request('https://site.exemplo/api/importar', { method: 'POST', body: JSON.stringify({ url: 'https://a.com/' }) }), env2, '', { waitUntil: p => esperas.push(p) }, DIA);
  assert.equal(r.status, 502); await Promise.all(esperas); assert.deepEqual(env2.fechadas, ['s9']);
  assert.equal((await tratarImportar(new Request('https://site.exemplo/api/importar', { method: 'POST', headers: { 'content-length': '5000' }, body: 'x'.repeat(5000) }), ambiente(), '', null, DIA)).status, 413);
});

test('pedido de outro site é recusado; método estranho e corpo quebrado também', async () => {
  const env = ambiente();
  assert.equal((await pedir(env, { url: 'https://react.dev/' }, { origem: 'https://outro.exemplo' })).status, 403);
  assert.equal((await pedir(env, { url: 'https://react.dev/' }, { origem: 'https://site.exemplo' })).status, 200);
  assert.equal((await tratarImportar(new Request('https://site.exemplo/api/importar', { method: 'DELETE' }), env, '', null, DIA)).status, 405);
  assert.equal((await tratarImportar(new Request('https://site.exemplo/api/importar', { method: 'POST', body: 'nao é json' }), env, '', null, DIA)).status, 400);
});
