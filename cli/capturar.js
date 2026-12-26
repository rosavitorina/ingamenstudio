import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CAPTURA_JS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../editor-telas/captura.js');
const LIMITE_ROLAGEM = 30000;

// Rola até o fim (imagens lazy) com limite, volta ao topo.
async function rolar(page) {
  await page.evaluate(async limite => {
    let y = 0;
    while (y < Math.min(document.documentElement.scrollHeight, limite)) { y += innerHeight * 0.8; scrollTo(0, y); await new Promise(r => setTimeout(r, 120)); }
    scrollTo(0, 0); await new Promise(r => setTimeout(r, 200));
  }, LIMITE_ROLAGEM);
}

const MAX_RECURSO = 3 * 1024 * 1024;
const esc = t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Troca URLs do servidor local (que será desligado) por data: URIs. O que não der (acima de 3 MB, erro) fica com o
// endereço e vai para captura.falhas: o Ingamen Studio avisa e oferece buscar na pasta do repositório.
export async function embutirRecursos(captura, origin) {
  const re = new RegExp(esc(origin) + "[^\"')\\s<>]*", "g"), cache = new Map(), falhas = new Set();
  async function dataUri(u) {
    if (!cache.has(u)) cache.set(u, (async () => {
      try {
        const r = await fetch(u.replace(/&amp;/g, "&")); const buf = Buffer.from(await r.arrayBuffer());
        if (!r.ok) { falhas.add(`${u} (HTTP ${r.status})`); return ""; }
        if (buf.length > MAX_RECURSO) { falhas.add(`${u} (maior que 3 MB)`); return ""; }
        return "data:" + (r.headers.get("content-type") || "application/octet-stream").split(";")[0] + ";base64," + buf.toString("base64");
      } catch (e) { falhas.add(`${u} (${e.message})`); return ""; }
    })());
    return cache.get(u);
  }
  async function troca(txt) {
    if (typeof txt !== "string" || !txt.includes(origin)) return txt;
    const achados = [...new Set(txt.match(re))];
    for (const u of achados) { const d = await dataUri(u); if (d) txt = txt.split(u).join(d); }
    return txt;
  }
  for (const e of captura.screen.els) {
    for (const k of ["src", "mask", "svg"]) if (e.p?.[k]) e.p[k] = await troca(e.p[k]);   // svg: <image href> dentro do desenho
    if (e.p?.fill?.css) e.p.fill.css = await troca(e.p.fill.css);
  }
  if (captura.screen.fill?.css) captura.screen.fill.css = await troca(captura.screen.fill.css);
  if (falhas.size) captura.falhas = [...falhas];
  return captura;
}

const caminho = u => new URL(u).pathname.replace(/index\.html?$/i, '').replace(/\/+$/, '');

// Uma página nova por rota: o estado de uma rota com erro não contamina a seguinte.
export async function capturarRota(browser, url, { timeoutMs = 20000 } = {}) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  try {
    const resp = await page.goto(url, { waitUntil: "networkidle", timeout: timeoutMs });
    if (resp && resp.status() >= 400) return { ok: false, motivo: `HTTP ${resp.status()}` };
    await rolar(page);
    await page.addScriptTag({ path: CAPTURA_JS });
    const json = await page.evaluate(() => capturaPagina({ baixar: false }));
    const r = { ok: true, status: resp ? resp.status() : 200, captura: await embutirRecursos(JSON.parse(json), new URL(url).origin) };
    if (caminho(page.url()) !== caminho(url)) return { ok: false, motivo: `redirecionou para ${new URL(page.url()).pathname}` };
    return r;
  } catch (e) {
    return { ok: false, motivo: String(e.message).split('\n')[0] };
  } finally {
    await page.close().catch(() => {});
  }
}
