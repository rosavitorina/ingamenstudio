// Descobre as rotas de um site: sitemap.xml, senão os links da página inicial (um nível).
async function doSitemap(base) {
  try {
    const r = await fetch(new URL('sitemap.xml', base), { signal: AbortSignal.timeout(3000) });
    if (!r.ok) return [];
    const locs = [...(await r.text()).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(m => m[1]);
    return locs.map(l => { try { const u = new URL(l); return new URL(u.pathname + u.search, base).href; } catch { return null; } }).filter(Boolean);
  } catch { return []; }
}

const interna = (href, base) => {
  try {
    const u = new URL(href, base);
    if (u.origin !== new URL(base).origin || !/^https?:$/.test(u.protocol)) return null;
    u.hash = '';
    u.pathname = u.pathname.replace(/index\.html?$/i, ''); // /index.html é a mesma página que /
    const ext = u.pathname.match(/\.([a-z0-9]+)$/i)?.[1]?.toLowerCase();
    if (ext && ext !== 'html' && ext !== 'htm') return null;
    return u.href;
  } catch { return null; }
};

export async function descobrirRotas(baseUrl, page, { max = 30 } = {}) {
  let candidatas = await doSitemap(baseUrl);
  if (!candidatas.length) {
    await page.goto(baseUrl, { waitUntil: 'networkidle' });
    candidatas = await page.$$eval('a[href]', as => as.map(a => a.getAttribute('href')));
  }
  const vistas = new Set(), todas = [];
  for (const h of [baseUrl, ...candidatas]) {
    const u = interna(h, baseUrl);
    if (u && !vistas.has(u)) { vistas.add(u); todas.push(u); }
  }
  return { rotas: todas.slice(0, max), cortadas: Math.max(0, todas.length - max) };
}
