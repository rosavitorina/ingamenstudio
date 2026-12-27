/* =====================================================================
   PNG EM TAMANHO REAL: a tela atual a 300 dpi, impressa em 100% sai do
   tamanho que a régua mostra (decalque de tatuagem). Parte do mesmo HTML/CSS
   do exportHTML, desenhado num canvas por um SVG <foreignObject>.
   ===================================================================== */
const PNG_LADO_MAX = 16384, PNG_AREA_MAX = 16777216;   // limites do Chrome (lado) e do Safari (área)
const AVISO_FONTES = 'Não deu para embutir as fontes: gerar o PNG precisa de internet.';
const avisoFonte = url => navigator.onLine
  ? `A fonte desta tela vem de ${new URL(url).host}, que não deixa copiar para o PNG. Troque por uma fonte da lista do Studio.`
  : AVISO_FONTES;
class AvisoPng extends Error {}   // aviso pronto para mostrar (o resto vira mensagem genérica)
const AVISO_IMAGEM = 'Uma imagem desta tela vem de outro site e não pode ser copiada para o PNG. Baixe a imagem e coloque de novo pelo Studio.';

/* "rosa 10x15,5cm.png": medida na unidade da régua (px vira cm), até 1 casa, vírgula, sem ",0" */
function nomePng(S, unidade){
  const u = unidade === 'pol' ? 'pol' : 'cm', n = v => String(Math.round(v / PX_POR[u] * 10) / 10).replace('.', ',');
  return `${String(S.name || 'tela').replace(/[\/\\:*?"<>|]/g, '-')} ${n(S.w)}x${n(S.h)}${u}.png`;
}

/* Insere o chunk pHYs (pixels por metro, unidade 1 = metro) logo depois do IHDR */
const CRC_TAB = Array.from({length: 256}, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function comPhys(bytes, dpi){
  const ppm = Math.round(dpi / 0.0254), ch = new Uint8Array(21), v = new DataView(ch.buffer);
  v.setUint32(0, 9); ch.set([112, 72, 89, 115], 4); v.setUint32(8, ppm); v.setUint32(12, ppm); ch[16] = 1;
  let c = 0xffffffff; for (let i = 4; i < 17; i++) c = CRC_TAB[(c ^ ch[i]) & 255] ^ (c >>> 8);
  v.setUint32(17, (c ^ 0xffffffff) >>> 0);
  const partes = [bytes.subarray(0, 33), ch];   // assinatura (8) + IHDR (25), e o pHYs logo depois
  for (let i = 33; i < bytes.length;) {   // um pHYs que o navegador já tenha gravado sai: dois deixariam o PNG inválido
    const len = new DataView(bytes.buffer, bytes.byteOffset + i, 4).getUint32(0), fim = i + 12 + len;
    if (String.fromCharCode(...bytes.subarray(i + 4, i + 8)) !== 'pHYs') partes.push(bytes.subarray(i, fim));
    i = fim;
  }
  const out = new Uint8Array(partes.reduce((t, b) => t + b.length, 0)); let o = 0;
  for (const b of partes) { out.set(b, o); o += b.length; }
  return out;
}

const pngCache = new Map();   // url -> data: (as fontes do Google não mudam durante a sessão)
async function paraDataUrl(url){
  if (pngCache.has(url)) return pngCache.get(url);
  const r = await fetch(url); if (!r.ok) throw new Error(r.status);
  const b = await r.blob();
  const d = await new Promise((ok, erro) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = erro; f.readAsDataURL(b); });
  pngCache.set(url, d); return d;
}
const ehFonte = url => /fonts\.g|\.(woff2?|ttf|otf)(\?|$)/i.test(url);
// url(...) com ou sem aspas; um data: entre aspas fica inteiro (mesmo com "url(%23m)" dentro dele)
const URL_CSS = /url\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|([^)'"\s]*))\s*\)/g;
const ficaComo = u => !u || /^(data:|#|%23)/i.test(u);
/* Troca cada url(...) de fora pelo conteúdo em data:, cada uma no seu lugar; base resolve os caminhos relativos */
async function embutirCss(css, base, deFonte){
  const mapa = new Map();
  for (const u of new Set([...css.matchAll(URL_CSS)].map(m => m[1] ?? m[2] ?? m[3]))) {
    if (ficaComo(u)) continue;
    const abs = new URL(u, base).href;
    try { mapa.set(u, await paraDataUrl(abs)); } catch { throw new AvisoPng(deFonte || ehFonte(abs) ? avisoFonte(abs) : AVISO_IMAGEM); }
  }
  return css.replace(URL_CSS, (m, a, b, c) => { const u = a ?? b ?? c; return mapa.has(u) ? `url("${mapa.get(u)}")` : m; });
}

/* O HTML exportado só desta tela, com só as fontes capturadas que ela usa (o resto do projeto não pode bloquear o PNG) */
function htmlDaTela(S){
  const usadas = [...new Set(['Inter', ...comPecas(S.els).filter(e => !e.hidden && isTextual(e)).map(e => e.p.font)])];
  const usaLink = h => usadas.some(f => decodeURIComponent(h).replace(/\+/g, ' ').includes('family=' + f));
  const usaFace = r => usadas.some(f => r.includes(`"${f}"`) || r.includes(`'${f}'`) || r.includes(`font-family: ${f};`));
  const todo = project;
  project = {...todo, screens: [S], fontLinks: (todo.fontLinks || []).filter(usaLink), fontFaces: (todo.fontFaces || []).filter(usaFace)};
  try { return exportHTML(S.id); } finally { project = todo; }
}

async function telaParaPng(id, dpi = 300){
  const S = project.screens.find(s => s.id === id), k = dpi / 96;
  const W = Math.round(S.w * k), H = Math.round(S.h * k);
  if (W > PNG_LADO_MAX) return {erro: `Esta tela é grande demais para virar PNG a ${dpi} dpi: o máximo é ${Math.floor(PNG_LADO_MAX / k)} px de largura.`};
  if (H > PNG_LADO_MAX) return {erro: `Esta tela é grande demais para virar PNG a ${dpi} dpi: o máximo é ${Math.floor(PNG_LADO_MAX / k)} px de altura.`};
  if (W * H > PNG_AREA_MAX) return {erro: `Esta tela é grande demais para virar PNG a ${dpi} dpi: o máximo é ${Math.floor(PNG_AREA_MAX / W / k)} px de altura com esta largura.`};
  try {
    const doc = new DOMParser().parseFromString(htmlDaTela(S), 'text/html'), base = location.href;
    let css = '';
    for (const l of doc.querySelectorAll('link[rel="stylesheet"]')) {
      let t; try { const r = await fetch(l.href); if (!r.ok) throw 0; t = await r.text(); } catch { throw new AvisoPng(avisoFonte(l.href)); }
      css += await embutirCss(t, l.href, true) + '\n';
    }
    for (const s of doc.querySelectorAll('style')) css += await embutirCss(s.textContent, base) + '\n';
    const sec = doc.getElementById('s-' + id);
    sec.removeAttribute('hidden'); sec.querySelectorAll('script').forEach(n => n.remove());
    // imagens nos estilos das peças (pintar só o desenho, camadas mescladas), em <img> e dentro de SVG
    for (const el of sec.querySelectorAll('[style]')) el.setAttribute('style', await embutirCss(el.getAttribute('style'), base));
    for (const el of sec.querySelectorAll('img, image, use, feImage')) for (const at of ['src', 'href', 'xlink:href']) {
      const v = el.getAttribute(at); if (ficaComo(v)) continue;
      try { el.setAttribute(at, await paraDataUrl(new URL(v, base).href)); } catch { throw new AvisoPng(AVISO_IMAGEM); }
    }
    // o que ainda apontar para fora não aparece num SVG desenhado no canvas: avisa em vez de sair faltando
    if ([...sec.querySelectorAll('[src], [href]:not(a), [xlink\\:href]')].some(el => ['src', 'href', 'xlink:href'].some(at => !ficaComo(el.getAttribute(at))))) throw new AvisoPng(AVISO_IMAGEM);
    // parado (sem animação), no canto, com a fonte do corpo; tela sem fundo fica transparente
    css += `.screen{margin:0!important;transform:none!important;font-family:'Inter',sans-serif}*{animation:none!important;transition:none!important}`;
    if (!fillCSS(S.fill)) css += `.screen{background:transparent!important}`;
    const casca = document.implementation.createHTMLDocument('');
    const div = casca.createElement('div'), st = casca.createElement('style');
    st.textContent = css; div.append(st, casca.importNode(sec, true));
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${S.w}" height="${S.h}"><foreignObject x="0" y="0" width="100%" height="100%">${new XMLSerializer().serializeToString(div)}</foreignObject></svg>`;
    const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await img.decode();
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d'); ctx.scale(k, k); ctx.drawImage(img, 0, 0);
    let blob; try { blob = await new Promise((ok, erro) => c.toBlob(b => b ? ok(b) : erro(), 'image/png')); } catch { throw new AvisoPng(AVISO_IMAGEM); }
    return {blob: new Blob([comPhys(new Uint8Array(await blob.arrayBuffer()), dpi)], {type: 'image/png'})};
  } catch (e) {
    return {erro: e instanceof AvisoPng ? e.message : 'Não deu para gerar o PNG desta tela.'};
  }
}

async function baixarPng(){
  const S = scr(), box = $('#mbox'); box.querySelector('.erro-png')?.remove();
  const b = box.querySelector('[data-act="dlpng"]'), rot = b?.querySelector('small'), txt = rot?.textContent; if (b) { b.disabled = true; rot.textContent = 'Gerando PNG…'; }
  const r = await telaParaPng(S.id);
  if (b) { b.disabled = false; rot.textContent = txt; }
  if (r.erro) { const p = document.createElement('p'); p.className = 'erro-png'; p.setAttribute('role', 'alert'); p.textContent = r.erro; box.firstElementChild.after(p); return; }
  download(nomePng(S, project.rulerUnit), r.blob, 'image/png');
}
