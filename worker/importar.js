// Importar por link: abre a página num navegador do Cloudflare (Browser Run), roda lá a mesma
// captura do favorito e devolve o resultado. É a única parte do Studio que depende de servidor.
export const LIMITE = 10;    // importações por pessoa por dia
export const TETO = 150;     // tentativas de todo mundo por dia (o plano grátis dá ~10 min de navegador)
export const TENTATIVAS = 15; // tentativas por pessoa por dia, contando as que falham: sem isso, links que nunca abrem gastariam o navegador de graça
const LARGURAS = [1280, 390];
const MAX_BYTES = 5 * 1024 * 1024;

const json = (status, corpo) => new Response(JSON.stringify(corpo), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });

// Só páginas públicas: http(s), porta padrão, nome de domínio (nada de IP, localhost ou rede interna).
export function urlValida(txt) {
  if (typeof txt !== 'string' || txt.length > 2000) return null;
  let u; try { u = new URL(txt.trim()); } catch { return null; }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
  if (u.username || u.password || u.port) return null;
  return hostPublico(u.hostname) ? u : null;
}
// Sem dependências de fora: também é colada no script que roda no Browser Run, para conferir o endereço final.
export function hostPublico(nome) {
  const h = String(nome).toLowerCase().replace(/\.$/, '');
  if (!h.includes('.') || h.includes(':') || /^[\d.]+$/.test(h) || /^0x/i.test(h)) return false;
  return !/(^|\.)(localhost|local|internal|lan|home|corp|intranet|test|invalid|example)$/.test(h);
}

async function chaveDe(ip, dia) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(dia + '|' + ip));
  return 'p:' + dia + ':' + [...new Uint8Array(d)].slice(0, 16).map(b => b.toString(16).padStart(2, '0')).join('');
}
const ler = async (kv, k) => Math.max(0, parseInt(await kv.get(k), 10) || 0);
const somar = (kv, k, n) => kv.put(k, String(n + 1), { expirationTtl: 172800 });

function codigoDaCaptura(alvo, largura, captura) {
  return `async ({ page }) => {
    try {
      await page.setViewportSize({ width: ${largura}, height: 800 });
      await page.goto(${JSON.stringify(alvo)}, { waitUntil: 'load', timeout: 20000 });
      await page.waitForTimeout(800);
      const fim = new URL(page.url());   // a página pode ter redirecionado para um endereço interno
      if (!/^https?:$/.test(fim.protocol) || !(${hostPublico.toString()})(fim.hostname)) return { ok: false, erro: 'destino' };
      await page.evaluate(${JSON.stringify(captura)});
      return { ok: true, json: await page.evaluate(() => capturaPagina({ baixar: false })) };
    } catch (e) { return { ok: false, erro: String(e && e.message || e).slice(0, 300) }; }
  }`;
}

// `captura` é o texto de editor-telas/captura.js. `agora` existe para os testes.
export async function tratarImportar(request, env, captura, ctx, agora = new Date()) {
  const dia = agora.toISOString().slice(0, 10);
  const ip = request.headers.get('cf-connecting-ip') || 'desconhecido';
  const kPessoa = await chaveDe(ip, dia), kTenta = kPessoa.replace('p:', 't:'), kGeral = 'g:' + dia;
  const usadas = await ler(env.LIMITE, kPessoa);
  const restantes = Math.max(0, LIMITE - usadas);

  if (request.method === 'GET') return json(200, { restantes, limite: LIMITE });
  if (request.method !== 'POST') return json(405, { erro: 'metodo' });
  const origem = request.headers.get('origin');
  if (origem && origem !== new URL(request.url).origin) return json(403, { erro: 'origem' });

  if (+request.headers.get('content-length') > 4000) return json(413, { erro: 'pedido' });
  let corpo; try { corpo = JSON.parse((await request.text()).slice(0, 4000)); } catch { return json(400, { erro: 'pedido' }); }
  const alvo = urlValida(corpo && corpo.url);
  if (!alvo) return json(400, { erro: 'link', restantes });
  const largura = LARGURAS.includes(corpo.largura) ? corpo.largura : LARGURAS[0];

  if (restantes <= 0) return json(429, { erro: 'limite', restantes: 0 });
  const [geral, tentou] = await Promise.all([ler(env.LIMITE, kGeral), ler(env.LIMITE, kTenta)]);
  if (tentou >= TENTATIVAS) return json(429, { erro: 'limite', restantes: 0 });
  if (geral >= TETO) return json(429, { erro: 'cota', restantes });
  // Toda tentativa conta aqui, antes de abrir o navegador; só a que dá certo desconta das 10 da pessoa.
  await Promise.all([somar(env.LIMITE, kGeral, geral), somar(env.LIMITE, kTenta, tentou)]);

  let r, texto, sessao;
  try {
    r = await env.BROWSER.script(codigoDaCaptura(alvo.href, largura, captura), { library: 'playwright', timeout: 35000 });
    sessao = r.headers.get('cf-browser-session-id');
    texto = await r.text();
  } catch { return json(502, { erro: 'falha', restantes }); }
  finally {   // o script não pode fechar o navegador por conta própria (dá 422); fecha mesmo se quem pediu já foi embora
    if (sessao) { const fechar = env.BROWSER.closeSession(sessao).catch(() => {}); if (ctx && ctx.waitUntil) ctx.waitUntil(fechar); else await fechar; }
  }

  if (r.status === 429) {
    // o navegador nem abriu: devolve a tentativa, senão a fila de um dia cheio gastaria o limite de quem só esperou
    await Promise.all([env.LIMITE.put(kGeral, String(geral), { expirationTtl: 172800 }), env.LIMITE.put(kTenta, String(tentou), { expirationTtl: 172800 })]);
    let espera = parseInt(r.headers.get('retry-after'), 10);
    if (!espera) try { espera = parseInt(JSON.parse(texto).retryAfter, 10); } catch { }
    return espera > 0 && espera <= 120 ? json(429, { erro: 'fila', espera, restantes }) : json(429, { erro: 'cota', restantes });
  }
  if (r.status === 408) return json(504, { erro: 'pagina', restantes });
  let res; try { res = JSON.parse(texto).result; } catch { }
  if (!r.ok || !res) return json(502, { erro: 'falha', restantes });
  if (!res.ok || typeof res.json !== 'string') return json(502, { erro: 'pagina', detalhe: String(res.erro || '').slice(0, 300), restantes });
  if (res.json.length > MAX_BYTES) return json(413, { erro: 'grande', restantes });
  // A captura roda dentro da página, então a página pode ter mexido nela: só segue se for um JSON de captura inteiro.
  let valida = false; try { const c = JSON.parse(res.json); valida = !!c && c.editorTelasCaptura === 1 && !!c.screen && Array.isArray(c.screen.els); } catch { }
  if (!valida) return json(502, { erro: 'pagina', restantes });

  await somar(env.LIMITE, kPessoa, usadas);
  return new Response(`{"captura":${res.json},"restantes":${restantes - 1}}`, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
}
