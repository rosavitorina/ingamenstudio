import { parse } from 'parse5';

const FRASEADOS = new Set('a abbr b bdi bdo br cite code data dfn em i kbd mark q s samp small span strong sub sup time u var wbr img'.split(' '));
const IGNORADOS = new Set(['script', 'style', 'noscript', 'template', 'svg', 'textarea', 'head']);
const SECOES = new Set(['section', 'header', 'footer', 'nav', 'main', 'article', 'aside', 'form']);
const ATRIBUTOS = ['alt', 'aria-label', 'title'];
const colapsa = s => s.replace(/\s+/g, ' ').trim();
const attr = (n, nome) => n.attrs?.find(a => a.name === nome)?.value;
const ehTexto = n => n.nodeName === '#text';
const ehElemento = n => n.tagName !== undefined;

// Recorta [ini, fim) tirando espaços das pontas; devolve null se ficar vazio.
function aparar(html, ini, fim) {
  const raw = html.slice(ini, fim), semIni = raw.trimStart(), semFim = semIni.trimEnd();
  if (!semFim) return null;
  const a = ini + (raw.length - semIni.length);
  return [a, a + semFim.length];
}

function nomeDaSecao(el) {
  const rotulo = attr(el, 'aria-label') || attr(el, 'id') || (attr(el, 'class') || '').split(/\s+/)[0];
  if (rotulo) return rotulo;
  const h = (function achar(n) { for (const c of n.childNodes || []) { if (/^h[1-6]$/.test(c.tagName)) return c; const r = ehElemento(c) && achar(c); if (r) return r; } })(el);
  const t = h && colapsa((h.childNodes || []).filter(ehTexto).map(c => c.value).join(' '));
  return t || el.tagName;
}

export function extrairTextos(html, arquivo) {
  const doc = parse(html, { sourceCodeLocationInfo: true });
  const itens = [];
  const nova = (tipo, secao, ini, fim, original, misto = false) =>
    /\p{L}/u.test(original.replace(/<[^>]*>/g, '')) && itens.push({ id: `${arquivo}#${itens.length + 1}`, arquivo, tipo, secao, original, misto, inicio: ini, fim, bruto: html.slice(ini, fim) });

  function atributos(el, secao) {
    for (const nome of ATRIBUTOS) {
      const loc = el.sourceCodeLocation?.attrs?.[nome], valor = attr(el, nome);
      if (!loc || !valor?.trim()) continue;
      const bruto = html.slice(loc.startOffset, loc.endOffset), eq = bruto.indexOf('=');
      let ini = loc.startOffset + eq + 1, fim = loc.endOffset;
      if (/["']/.test(html[ini])) { ini++; fim--; }
      nova(nome, secao, ini, fim, valor.trim());
    }
  }

  function leaf(el, secao) {
    const loc = el.sourceCodeLocation;
    if (!loc?.startTag) return;
    const textos = el.childNodes.filter(ehTexto);
    const soTexto = el.childNodes.every(c => ehTexto(c) || c.nodeName === '#comment');
    const r = aparar(html, loc.startTag.endOffset, loc.endTag?.startOffset ?? loc.endOffset);
    if (!r) return;
    if (soTexto && textos.length === 1) nova(el.tagName, secao, r[0], r[1], colapsa(textos[0].value));
    else nova(el.tagName, secao, r[0], r[1], colapsa(html.slice(r[0], r[1])), true);
  }

  function andar(el, secao) {
    if (ehElemento(el) && IGNORADOS.has(el.tagName)) return;
    if (ehElemento(el)) {
      if (SECOES.has(el.tagName)) secao = nomeDaSecao(el);
      atributos(el, secao);
      const temTexto = el.childNodes.some(c => ehTexto(c) && c.value.trim());
      const soFraseados = el.childNodes.every(c => !ehElemento(c) || FRASEADOS.has(c.tagName));
      if (temTexto && soFraseados) { leaf(el, secao); // atributos dos filhos (ex.: <img alt>) continuam valendo
        (function filhos(n) { for (const c of n.childNodes) if (ehElemento(c)) { atributos(c, secao); filhos(c); } })(el); return; }
    }
    for (const c of el.childNodes || []) {
      if (ehTexto(c)) {
        const loc = c.sourceCodeLocation, r = loc && aparar(html, loc.startOffset, loc.endOffset);
        if (r && c.value.trim()) nova('texto', secao, r[0], r[1], colapsa(c.value));
      } else if (ehElemento(c)) andar(c, secao);
    }
  }

  (function cabecalho(n) {
    for (const c of n.childNodes || []) {
      if (c.tagName === 'head') {
        for (const h of c.childNodes) {
          const loc = h.sourceCodeLocation;
          if (h.tagName === 'title' && loc?.startTag) { const r = aparar(html, loc.startTag.endOffset, loc.endTag?.startOffset ?? loc.endOffset); if (r) nova('titulo-pagina', 'Cabeçalho da página (SEO)', r[0], r[1], colapsa(html.slice(...r).replace(/&amp;/g, '&'))); }
          if (h.tagName === 'meta' && attr(h, 'name') === 'description' && attr(h, 'content')?.trim()) {
            const l = loc.attrs.content, bruto = html.slice(l.startOffset, l.endOffset); let ini = l.startOffset + bruto.indexOf('=') + 1, fim = l.endOffset;
            if (/["']/.test(html[ini])) { ini++; fim--; }
            nova('descricao-pagina', 'Cabeçalho da página (SEO)', ini, fim, attr(h, 'content').trim());
          }
        }
      } else if (c.tagName === 'body') andar(c, 'Página');
      else cabecalho(c);
    }
  })(doc);
  return itens;
}
