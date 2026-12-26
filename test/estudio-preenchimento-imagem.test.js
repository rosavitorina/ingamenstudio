import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio } from './helpers/estudio.js';

// PNG 100x100 transparente com um desenho opaco de 40x20 no meio (feito no próprio navegador)
const pngComMargem = () => {
  const c = document.createElement('canvas'); c.width = c.height = 100;
  const g = c.getContext('2d'); g.fillStyle = '#ff0000'; g.fillRect(30, 40, 40, 20);
  return c.toDataURL('image/png');
};

test('imagem do computador: entra transparente, sem bordas vazias e com a caixa na proporção do desenho', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    await page.evaluate(() => { addAt('c:img', 200, 200); renderInspector(); });
    const dataURL = await page.evaluate(pngComMargem);
    const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.click('#right input[data-upload="p.src"]')]);
    await fc.setFiles({ name: 'desenho.png', mimeType: 'image/png', buffer: Buffer.from(dataURL.split(',')[1], 'base64') });
    await page.waitForFunction(() => byId(sel[0]).p.src.startsWith('data:'));
    const r = await page.evaluate(async () => {
      const el = byId(sel[0]), img = await carregarImg(el.p.src);
      return { w: el.w, h: el.h, cx: el.x + el.w / 2, fill: el.p.fill.type, clip: el.p.bgClip, nat: [img.naturalWidth, img.naturalHeight],
        bg: getComputedStyle(document.querySelector(`#els [data-id="${el.id}"]`)).backgroundImage + getComputedStyle(document.querySelector(`#els [data-id="${el.id}"]`)).backgroundColor };
    });
    assert.deepEqual(r.nat, [40, 20], 'bordas transparentes cortadas');
    assert.equal(r.w / r.h, 2, 'caixa com a proporção do desenho');
    assert.equal(r.cx, 200, 'mesmo centro');
    assert.equal(r.fill, 'none'); assert.equal(r.clip, 'text');
    assert.match(r.bg, /^none(rgba\(0, 0, 0, 0\)|transparent)$/, 'sem fundo pintado');
    // imagem do painel (Imagens do repositório) também entra com a caixa justa
    await page.evaluate(async src => { await guardarImagemRepo('dragao.png', src); addImagemRepo(project.imagensRepo.length - 1, 300, 600); }, dataURL);
    await page.waitForFunction(() => { const e = byId(sel[0]); return e.w / e.h === 2; });
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('preenchimento pinta o desenho e o texto, não a caixa (e dá para voltar ao fundo)', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    const r = await page.evaluate(src => {
      addAt('c:img', 100, 100); const img = byId(sel[0]);
      usarImagem(img, { src, w: 100, h: 100 }); img.p.fill = { ...img.p.fill, type: 'linear', c1: '#ff0000', c2: '#0000ff', angle: 90 };
      addAt('c:h1', 200, 300); const tx = byId(sel[0]);
      addAt('c:btn', 200, 400); const bt = byId(sel[0]);
      render();
      const no = id => document.querySelector(`#els [data-id="${id}"]`);
      const camada = no(img.id).firstElementChild, cs = getComputedStyle(camada);
      const out = {
        imgFundo: getComputedStyle(no(img.id)).backgroundImage, camadaBg: cs.backgroundImage, camadaMask: cs.webkitMaskImage || cs.maskImage,
        txtClipNovo: tx.p.bgClip, btnClip: bt.p.bgClip, exporta: /mask: url\((&quot;|\")data:image\/png/.test(exportHTML(cur)),
      };
      // texto: escolher um gradiente pelo Inspetor pinta as letras
      sel = [tx.id]; renderInspector();
      const tipo = document.querySelector('#right select[data-k="p.fill.type"]'); tipo.value = 'linear'; tipo.dispatchEvent(new Event('change', { bubbles: true }));
      const ct = getComputedStyle(no(tx.id));
      out.txtClip = ct.webkitBackgroundClip || ct.backgroundClip; out.txtFill = ct.webkitTextFillColor;
      // e "O fundo da caixa" volta ao jeito antigo
      const onde = document.querySelector('#right select[data-k="p.bgClip"]'); onde.value = ''; onde.dispatchEvent(new Event('change', { bubbles: true }));
      out.txtClipDepois = getComputedStyle(no(tx.id)).webkitBackgroundClip;
      return out;
    }, await page.evaluate(pngComMargem));
    assert.equal(r.imgFundo, 'none', 'a caixa da imagem não ganha fundo');
    assert.match(r.camadaBg, /linear-gradient/); assert.match(r.camadaMask, /url\("data:image\/png/);
    assert.equal(r.txtClipNovo, 'text', 'texto novo já pinta as letras');
    assert.equal(r.btnClip, undefined, 'botão continua pintando o fundo');
    assert.ok(r.exporta, 'HTML exportado igual ao canvas');
    assert.equal(r.txtClip, 'text'); assert.equal(r.txtFill, 'rgba(0, 0, 0, 0)');
    assert.notEqual(r.txtClipDepois, 'text');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('puxar a seleção: cantos aumentam por inteiro; laterais mudam só largura ou altura (imagem estica, texto reorganiza)', async () => {
  const { browser, page, erros } = await abrirEstudio();
  const puxar = async (dir, dx, dy, shift) => {
    const h = await page.locator(`#overlay .hd[data-dir="${dir}"]`).boundingBox();
    await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await page.mouse.down();
    if (shift) await page.keyboard.down('Shift');
    await page.mouse.move(h.x + h.width / 2 + dx, h.y + h.height / 2 + dy, { steps: 6 }); await page.mouse.up();
    if (shift) await page.keyboard.up('Shift');
    return page.evaluate(() => { const e = byId(sel[0]); return { x: e.x, y: e.y, w: e.w, h: e.h, size: e.p.size }; });
  };
  try {
    await page.evaluate(src => { addAt('c:img', 300, 300); const el = byId(sel[0]); usarImagem(el, { src, w: 200, h: 100 }); Object.assign(el, { x: 200, y: 250, w: 200, h: 100 }); commit(); render(); }, await page.evaluate(pngComMargem));
    const z = await page.evaluate(() => zoom);
    const img = await puxar('se', 100 * z, 50 * z);
    assert.ok(img.w > 280 && Math.abs(img.w / img.h - 2) < 0.05, 'canto aumenta a imagem inteira: ' + JSON.stringify(img));
    const lado = await puxar('e', 60 * z, 0);
    const fit = await page.evaluate(() => byId(sel[0]).p.fit);
    assert.ok(lado.w > img.w && lado.h === img.h, 'lateral muda só a largura: ' + JSON.stringify(lado));
    assert.equal(fit, 'fill', 'e a imagem estica junto (não sobra caixa vazia)');
    const alt = await puxar('s', 0, 40 * z);
    assert.ok(alt.h > lado.h && alt.w === lado.w, 'alça de baixo muda só a altura');

    // texto: canto aumenta a letra junto; lateral só alarga e o texto se reorganiza
    await page.evaluate(() => { addAt('c:h1', 300, 500); const el = byId(sel[0]); Object.assign(el, { x: 150, y: 480, w: 300, h: 44 }); el.p.size = 32; render(); });
    const t = await puxar('se', 150 * z, 22 * z);
    assert.ok(t.w > 420 && Math.abs(t.size / 32 - t.w / 300) < 0.02, 'canto: a letra acompanha: ' + JSON.stringify(t));
    const t3 = await puxar('se', 60 * z, 0, true);
    assert.ok(t3.w > t.w && t3.size === t.size, 'com Shift só a caixa muda');

    // o caso do print: parágrafo longo numa caixa estreita e baixa, vazando. Puxar a lateral tem que resolver.
    await page.evaluate(() => { addAt('c:p', 300, 300); const el = byId(sel[0]); el.p.text = 'Acredito que ninguém deveria precisar imaginar como uma arte ficará na própria pele. '.repeat(4); Object.assign(el, { x: 200, y: 290, w: 171, h: 25 }); render(); });
    const p0 = await page.evaluate(() => byId(sel[0]).p.size);
    const pl = await puxar('e', 250 * z, 0);
    const cabe = await page.evaluate(() => { const n = document.querySelector(`#els [data-id="${sel[0]}"] .t`); return n.offsetHeight <= byId(sel[0]).h; });
    assert.ok(pl.w > 400 && pl.size === p0, 'lateral: alarga sem mudar a letra: ' + JSON.stringify(pl));
    assert.ok(pl.h > 25 && cabe, 'a caixa cresce até caber o texto: ' + JSON.stringify(pl));
    assert.equal(pl.y, 290, 'cresce para baixo');

    await page.evaluate(() => { addAt('c:btn', 300, 700); render(); });
    const b0 = await page.evaluate(() => byId(sel[0]).p.size), b = await puxar('e', 80 * z, 0);
    assert.equal(b.size, b0, 'botão continua mudando só a caixa');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('altura do texto acompanha o conteúdo: cresce e diminui ao editar (botão não muda)', async () => {
  const { browser, page, erros } = await abrirEstudio();
  try {
    const longo = 'Acredito que ninguém deveria precisar imaginar como uma arte ficará na própria pele. '.repeat(3);
    await page.evaluate(() => { addAt('c:p', 200, 300); renderInspector(); });
    const campo = page.locator('#right textarea[data-k="p.text"]');
    const h = () => page.evaluate(() => byId(sel[0]).h);
    await campo.fill(longo); const alto = await h();
    await campo.fill('Oi'); const baixo = await h();
    assert.ok(alto > 100, 'texto grande: caixa alta (' + alto + ')');
    assert.ok(baixo < 30, 'texto pequeno: caixa volta a ser baixa (' + baixo + ')');
    // digitando direto no canvas
    const n = await page.locator(`#els [data-id="${await page.evaluate(() => sel[0])}"]`).boundingBox();
    await page.mouse.dblclick(n.x + n.width / 2, n.y + n.height / 2);
    await page.keyboard.type(longo);
    const digitando = await h();
    await page.mouse.click(5, 500);   // fora: termina a edição
    assert.ok(digitando > 100, 'cresce enquanto digita (' + digitando + ')');
    assert.ok(await h() > 100);
    // botão mantém a altura desenhada
    await page.evaluate(() => { addAt('c:btn', 200, 600); renderInspector(); });
    await page.locator('#right textarea[data-k="p.text"], #right input[data-k="p.text"]').first().fill('Ok');
    assert.equal(await h(), 48);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});
