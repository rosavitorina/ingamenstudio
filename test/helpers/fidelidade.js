import { chromium } from 'playwright';

// Compara o canvas do estúdio com o HTML exportado da mesma tela, pixel a pixel.
// Devolve { pct: % de pixels que diferem mais que `tol` em algum canal, w, h }.
export async function compararCanvasComExport(page, screenId, { tol = 48, mutarHtml = h => h } = {}) {
  await page.evaluate(id => {
    go(id); setZoom(1); sel = []; $('#midOn').checked = false; $('#gridOn').checked = false; render();
  }, screenId);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  const { w, h } = await page.evaluate(() => ({ w: scr().w, h: scr().h }));
  const img1 = await page.locator('#stage').screenshot();
  const html = mutarHtml(await page.evaluate(id => exportHTML(id), screenId));

  const browser = page.context().browser();
  const p2 = await browser.newPage({ viewport: { width: Math.max(w + 40, 800), height: Math.max(h + 40, 600) } });
  try {
    await p2.setContent(html, { waitUntil: 'networkidle' });
    await p2.evaluate(() => document.fonts.ready);
    await p2.waitForTimeout(300);
    const img2 = await p2.locator(`#s-${screenId}`).screenshot();
    const cmp = await browser.newPage();
    try {
      return await cmp.evaluate(async ([a, b, tol]) => {
        const load = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.src = src; });
        const [ia, ib] = await Promise.all([load('data:image/png;base64,' + a), load('data:image/png;base64,' + b)]);
        const w = Math.min(ia.width, ib.width), h = Math.min(ia.height, ib.height);
        const px = i => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, w, h).data; };
        const da = px(ia), db = px(ib); let ruins = 0;
        for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - db[i]) > tol || Math.abs(da[i + 1] - db[i + 1]) > tol || Math.abs(da[i + 2] - db[i + 2]) > tol) ruins++;
        return { pct: ruins / (w * h) * 100, w, h, tamanhos: [ia.width, ia.height, ib.width, ib.height] };
      }, [img1.toString('base64'), img2.toString('base64'), tol]);
    } finally { await cmp.close(); }
  } finally { await p2.close(); }
}
