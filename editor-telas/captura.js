/* =====================================================================
   CAPTURA DE PÁGINA
   capturaPagina() roda DENTRO da página aberta (via favorito/bookmarklet).
   Ela percorre os elementos visíveis, lê o estilo calculado de cada um e
   gera elementos no formato deste editor (posição absoluta). É uma "foto"
   editável: o layout responsivo e o JavaScript da página não vêm junto.
   ===================================================================== */
function capturaPagina(opts){
  opts = opts || {};
  const de = document.documentElement, W = de.clientWidth, H = Math.min(Math.max(de.scrollHeight, document.body.scrollHeight), 30000);
  const sx = scrollX, sy = scrollY, out = [], MAX = 3000;
  const r1 = n => Math.round(n * 10) / 10;
  // Normaliza qualquer cor (rgb, oklch, nomes...) desenhando 1 pixel num canvas
  const cv = document.createElement('canvas'); cv.width = cv.height = 1;
  const cx = cv.getContext('2d', {willReadFrequently: true}), cache = {};
  function col(c){
    if (!c) return null; if (cache[c]) return cache[c];
    cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1);
    const d = cx.getImageData(0, 0, 1, 1).data, a = Math.round(d[3] / 255 * 100) / 100;
    const hex = '#' + [d[0], d[1], d[2]].map(v => v.toString(16).padStart(2, '0')).join('');
    return cache[c] = {hex, a, css: a === 1 ? hex : `rgba(${d[0]}, ${d[1]}, ${d[2]}, ${a})`};
  }
  function splitTop(s){ const parts = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(') d++; if (ch === ')') d--; if (ch === ',' && !d) { parts.push(cur.trim()); cur = ''; } else cur += ch; } if (cur.trim()) parts.push(cur.trim()); return parts; }
  const box = r => ({x: r1(r.left + sx), y: r1(r.top + sy), w: r1(r.width), h: r1(r.height)});
  let K = 1; // escala acumulada dos pais (ex.: folha reduzida com scale)
  const scaleP = (p, k) => { ['size', 'ls', 'pad', 'radius', 'borderW', 'glass', 'strokeW'].forEach(n => { if (p[n]) p[n] = r1(p[n] * k); }); if (p.shadow) ['x', 'y', 'blur', 'spread'].forEach(n => p.shadow[n] = r1(p.shadow[n] * k)); };
  let ZP = [], seq = 0, OPA = 1; // caminho de z-index (contextos de empilhamento) para ordenar as camadas; OPA: opacidade acumulada dos pais
  // HREF: o href cru do link em volta (o Studio transforma em vínculo entre telas); o a.href resolvido apontaria para
  // o endereço do Studio quando a página roda num srcdoc (importação do GitHub)
  let HREF = '';
  const push = o => { if (HREF && o.p) o.p.href = HREF; if (out.length < MAX) { if (K !== 1 && o.p) scaleP(o.p, K); if (OPA < 1 && o.p) o.p.opacity = Math.round((o.p.opacity ?? 1) * OPA * 100) / 100; o._z = ZP; o._i = seq++; out.push(o); } };
  const zcmp = (a, b) => { for (let i = 0; i < Math.max(a._z.length, b._z.length); i++) { const d = (a._z[i] || 0) - (b._z[i] || 0); if (d) return d; } return a._i - b._i; };
  const fam = f => (f.split(',')[0] || 'Inter').replace(/["']/g, '').trim();
  const nm = (tag, t) => tag.toLowerCase() + (t ? ' · ' + t.replace(/\s+/g, ' ').slice(0, 28) : '');
  const TAGS = {H1:'h1',H2:'h2',H3:'h3',H4:'h4',H5:'h5',H6:'h6',P:'p',A:'a',BUTTON:'button',LI:'li',LABEL:'label',SPAN:'span',BLOCKQUOTE:'blockquote',STRONG:'strong',EM:'em',SMALL:'small',TD:'td',TH:'th'};
  const BLOCK = /^(block|flex|grid|list-item|table|flow-root|inline-flex|inline-grid|inline-block|table-cell|table-row)/;
  const SKIP = new Set(['SCRIPT','STYLE','NOSCRIPT','TEMPLATE','HEAD','META','LINK','BR','WBR','TITLE']);

  // Visual de "caixa" do elemento: fundo, borda, cantos, sombra, opacidade, vidro
  function deco(cs, r){
    const p = {}, lines = []; let has = false;
    const bg = col(cs.backgroundColor), bi = cs.backgroundImage;
    if (bi && bi !== 'none') {   // cada camada leva a própria posição, tamanho e repetição
      const L = splitTop(bi), pos = splitTop(cs.backgroundPosition), siz = splitTop(cs.backgroundSize), rep = splitTop(cs.backgroundRepeat);
      let css = L.map((l, i) => l === 'none' ? '' : `${l} ${pos[i % pos.length] || '0% 0%'} / ${siz[i % siz.length] || 'auto'} ${rep[i % rep.length] || 'repeat'}`).filter(Boolean).join(', ');
      if (bg && bg.a > 0) css += (css ? ', ' : '') + bg.css;
      if (css) { p.fill = {type: 'raw', css, c1: bg ? bg.hex : '#ffffff'}; has = true; }
    } else if (bg && bg.a > 0) { p.fill = {type: 'solid', c1: bg.css}; has = true; }
    if (p.fill && (cs.backgroundClip === 'text' || cs.webkitBackgroundClip === 'text')) p.bgClip = 'text';   // texto em degradê
    const S = ['Top', 'Right', 'Bottom', 'Left'], bw = S.map(s => cs['border' + s + 'Style'] === 'none' ? 0 : parseFloat(cs['border' + s + 'Width']) || 0);
    if (bw[0] > 0 && bw.every(v => v === bw[0])) {
      const bc = col(cs.borderTopColor);
      if (bc.a > 0) { p.borderW = bw[0]; p.borderS = ['dashed', 'dotted', 'double'].includes(cs.borderTopStyle) ? cs.borderTopStyle : 'solid'; p.borderC = bc.css; has = true; }
    } else bw.forEach((w, i) => { // bordas de um lado só viram linhas
      const bc = w && col(cs['border' + S[i] + 'Color']); if (!w || !bc || !bc.a) return;
      const b = box(r);
      lines.push({kind: 'box', tag: 'div', name: 'borda ' + S[i].toLowerCase(), x: i === 1 ? b.x + b.w - w : b.x, y: i === 2 ? b.y + b.h - w : b.y, w: i % 2 ? w : b.w, h: i % 2 ? b.h : w, p: {fill: {type: 'solid', c1: bc.css}}});
    });
    const rad = cs.borderTopLeftRadius;
    if (rad && rad !== '0px') { p.radius = rad.endsWith('%') ? Math.round(Math.min(r.width, r.height) * parseFloat(rad) / 100) : Math.round(parseFloat(rad)); }
    if (cs.boxShadow && cs.boxShadow !== 'none') {
      const first = splitTop(cs.boxShadow)[0];
      const m = first.match(/^(\S+\(.*?\)|#\w+|[a-z]+)?\s*(-?[\d.]+)px\s+(-?[\d.]+)px(?:\s+(-?[\d.]+)px)?(?:\s+(-?[\d.]+)px)?/);
      const c = m && col(m[1] || 'rgba(0,0,0,.2)');
      if (m && c.a > 0) { p.shadow = {on: true, inset: /inset/.test(first), x: +m[2], y: +m[3], blur: +(m[4] || 0), spread: +(m[5] || 0), c: c.hex, a: c.a, soft: 1}; has = true; }
    }
    const gb = (cs.backdropFilter || '').match(/blur\(([\d.]+)px/); if (gb) { p.glass = +gb[1]; has = true; }
    if (+cs.opacity < 1) p.opacity = +cs.opacity;
    const mi = cs.maskImage || cs.webkitMaskImage;
    if (mi && mi !== 'none') p.mask = splitTop(mi).length === 1 ? mi + ' ' + (cs.maskPosition || cs.webkitMaskPosition) + ' / ' + (cs.maskSize || cs.webkitMaskSize) + ' ' + (cs.maskRepeat || cs.webkitMaskRepeat) : mi;
    return {p, has, lines};
  }
  function textProps(cs){
    const size = parseFloat(cs.fontSize) || 16, c = col(cs.webkitTextFillColor || cs.color);   // -webkit-text-fill-color vence color
    const tp = {font: fam(cs.fontFamily), size, weight: parseInt(cs.fontWeight) || 400, color: c ? c.css : '#111827',
      lh: cs.lineHeight === 'normal' ? 1.2 : Math.round(parseFloat(cs.lineHeight) / size * 100) / 100,
      ls: parseFloat(cs.letterSpacing) || 0, italic: cs.fontStyle === 'italic', upper: cs.textTransform === 'uppercase',
      underline: /underline/.test(cs.textDecorationLine)};
    // contorno das letras (-webkit-text-stroke). Miolo transparente = letra vazada: a cor passa a ser a do contorno,
    // para o texto não sumir se a pessoa desmarcar "Letra vazada". Texto em degradê (background-clip: text) não conta como vazado.
    const sw = parseFloat(cs.webkitTextStrokeWidth) || 0;
    if (sw > 0) {
      const sc = col(cs.webkitTextStrokeColor);
      tp.strokeW = r1(sw); tp.strokeC = sc ? sc.css : tp.color;
      if (c && c.a === 0 && cs.backgroundClip !== 'text' && cs.webkitBackgroundClip !== 'text') { tp.vazado = true; tp.color = tp.strokeC; }
    }
    return tp;
  }
  // "Folha de texto": tem texto próprio e nenhum filho em bloco
  function isTextLeaf(el){
    let txt = false;
    for (const n of el.childNodes) {
      if (n.nodeType === 3 && n.textContent.trim()) txt = true;
      else if (n.nodeType === 1 && !['svg', 'IMG', 'BR'].includes(n.tagName) && BLOCK.test(getComputedStyle(n).display)) return false;
    }
    return txt;
  }
  // Linha única que mistura tamanhos/pesos/cores ("3 sessões" com o 3 grande) ou tem ícone no meio: juntar tudo num
  // texto só perdia a diferença e punha o texto em cima do ícone. Aí cada pedaço vira o seu próprio texto.
  function linhaMista(el, cs){
    const rg = document.createRange(); rg.selectNodeContents(el);
    const lh = Math.max(lineH(cs), ...[...el.children].map(n => n.getBoundingClientRect().height));
    if (rg.getBoundingClientRect().height >= lh * 1.5) return false;   // parágrafo com <b>/<a> no meio continua um texto só
    const base = textProps(cs);
    return [...el.children].some(n => {
      if (n.tagName === 'BR') return false;
      if (n.tagName === 'IMG' || n.tagName.toLowerCase() === 'svg') return true;
      if (!n.textContent.trim()) return false;
      const t = textProps(getComputedStyle(n));
      return t.size !== base.size || t.weight !== base.weight || t.color !== base.color || t.font !== base.font;
    });
  }
  // Negrito, itálico, sublinhado, riscado e cor de trechos dentro do texto ("Faltam 3 tarefas no marco <b>Pix no ar</b>"):
  // vira p.html, o mesmo formato do texto com formatação em partes do estúdio (que limpa de novo ao importar)
  function ricoDe(el, cs){
    const base = textProps(cs), escH = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    let achou = false;
    const andar = (n, pai) => [...n.childNodes].map(c => {
      if (c.nodeType === 3) return escH(c.textContent.replace(/\s+/g, ' '));
      if (c.nodeType !== 1) return '';
      if (c.tagName === 'BR') return '\n';
      const k = getComputedStyle(c);
      if (k.display === 'none' || c.tagName.toLowerCase() === 'svg' || c.tagName === 'IMG') return '';
      const t = textProps(k), tags = [];
      if (t.weight >= 600 && pai.weight < 600) tags.push('b');
      if (t.italic && !pai.italic) tags.push('i');
      if (/underline/.test(k.textDecorationLine) && !pai.underline) tags.push('u');
      if (/line-through/.test(k.textDecorationLine)) tags.push('s');
      const cor = t.color !== pai.color ? t.color : '';
      if (tags.length || cor) achou = true;
      const dentro = andar(c, {...t, underline: pai.underline || tags.includes('u')});
      return tags.map(x => `<${x}>`).join('') + (cor ? `<span style="color: ${cor}">` : '') + dentro + (cor ? '</span>' : '') + tags.reverse().map(x => `</${x}>`).join('');
    }).join('');
    const html = andar(el, base).replace(/^\s+|\s+$/g, '');
    return achou ? html : '';
  }
  // Leitores de tela (.sr-only, 1×1 px com recorte): não aparece na tela
  const soLeitor = (cs, r) => r.width <= 1.5 && r.height <= 1.5 && (cs.overflow === 'hidden' || cs.clipPath !== 'none' || cs.clip !== 'auto');
  // Texto maior que a área que o mostra (bloco de código com altura máxima, lista com overflow: hidden): corta a caixa
  // no limite de baixo/da direita e liga p.clip, senão o resto do texto aparece por cima do que vem depois
  function cortarTexto(b, tp, cs, r, clip){
    let lim = clip;
    if (cs.overflowX !== 'visible' || cs.overflowY !== 'visible') lim = {l: lim.l, t: lim.t, r: Math.min(lim.r, r.right), b: Math.min(lim.b, r.bottom)};
    const baixo = lim.b + sy, dir = lim.r + sx;
    if (b.y + b.h > baixo + 1 && baixo > b.y) { b.h = r1(baixo - b.y); tp.clip = true; }
    if (b.x + b.w > dir + 1 && dir > b.x) { b.w = r1(dir - b.x); tp.clip = true; }
    return tp.clip && b.h < lineH(cs) * .5 ? null : b;   // sobrou só uma lasca da linha: fica de fora
  }
  const visible = (r, c) => r.width > .5 && r.height > .5 && r.right > c.l && r.left < c.r && r.bottom > c.t && r.top < c.b;

  // Geometria: sem rotação usa o retângulo visível; com rotação usa o tamanho real e o centro
  function geo(el, r, rot){
    if (!rot || el.offsetWidth == null) return box(r);
    const w = r1(el.offsetWidth * K), h = r1(el.offsetHeight * K);
    return {x: r1(r.left + sx + r.width / 2 - w / 2), y: r1(r.top + sy + r.height / 2 - h / 2), w, h};
  }
  function place(o, el, r, rot){ Object.assign(o, geo(el, r, rot)); if (rot) o.p.rot = rot; push(o); }
  const lineH = cs => cs.lineHeight === 'normal' ? parseFloat(cs.fontSize) * 1.2 : parseFloat(cs.lineHeight);
  // ::before/::after que cobrem o elemento inteiro (padrões de fundo, sobreposições)
  const perdidas = new Set();   // imagens de ::before/::after que não dá para posicionar: o Studio avisa que faltaram
  const temPseudo = ps => ps.content && ps.content !== 'none' && ps.display !== 'none' && +ps.opacity !== 0;
  const cobre = ps => (ps.position === 'absolute' || ps.position === 'fixed') && [ps.top, ps.left, ps.right, ps.bottom].every(v => v === '0px');
  function pseudo(el, r, rot, which){
    const ps = getComputedStyle(el, which);
    if (!temPseudo(ps)) return;
    if (!cobre(ps)) {
      if (parseFloat(ps.width) > .5 && parseFloat(ps.height) > .5 && ps.visibility !== 'hidden') for (const m of ps.backgroundImage.matchAll(/url\((["']?)([^"')]+)\1\)/g)) if (!/^data:/.test(m[2])) perdidas.add(m[2]);
      return;
    }
    const d = deco(ps, r);
    if (d.has) place({kind: 'box', tag: 'div', name: el.tagName.toLowerCase() + ' ' + which, p: d.p}, el, r, rot);
  }

  function walk(el, clip, inText, rot0, sc0, zp0, op0 = 1, cf0 = null){
    if (out.length >= MAX || SKIP.has(el.tagName)) return;
    const h = el.closest?.('a[href]')?.getAttribute('href') || ''; HREF = h.length <= 2048 ? h : '';
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || +cs.opacity === 0) return;
    // visibility: hidden esconde só o próprio elemento; um filho com visibility: visible continua aparecendo
    const invis = cs.visibility === 'hidden' || cs.visibility === 'collapse';
    const r = el.getBoundingClientRect(), tag = el.tagName, shown = !invis && visible(r, clip);
    if (soLeitor(cs, r)) return;
    OPA = op0;
    let rot = rot0, sc = sc0;
    if (cs.transform && cs.transform !== 'none') { const m = new DOMMatrix(cs.transform); rot += Math.atan2(m.b, m.a) * 180 / Math.PI; sc *= Math.hypot(m.a, m.b); }
    K = Math.round(sc * 1000) / 1000;
    const zp = cs.zIndex !== 'auto' && (cs.position !== 'static' || /flex|grid/.test(getComputedStyle(el.parentElement || el).display)) ? [...zp0, +cs.zIndex] : zp0;
    ZP = zp;
    rot = Math.round(rot * 10) / 10;
    if (tag === 'IMG' || tag === 'VIDEO' || tag === 'CANVAS') {
      if (!shown) return;
      let src = '';
      if (tag === 'IMG') src = el.currentSrc || el.src; else if (tag === 'VIDEO') src = el.poster || '';
      else try { src = el.toDataURL('image/webp', .8); } catch (e) {}
      const d = deco(cs, r);
      place({kind: 'image', tag: 'div', name: (tag === 'VIDEO' ? 'vídeo' : 'imagem') + (el.alt ? ' · ' + el.alt.slice(0, 28) : ''),
        p: Object.assign(d.p, {src, fit: ['cover', 'contain'].includes(cs.objectFit) ? cs.objectFit : 'fill'})}, el, r, rot);
      return;
    }
    if (tag.toLowerCase() === 'svg') {
      if (!shown) return;
      // ícone quase todo escondido pela caixa com rolagem (item de lista cortado no fim): sem como cortar aqui, fica de fora
      if (Math.max(0, Math.min(r.bottom, clip.b) - Math.max(r.top, clip.t)) * Math.max(0, Math.min(r.right, clip.r) - Math.max(r.left, clip.l)) < r.width * r.height * .5) return;
      const c = el.cloneNode(true), src = [el, ...el.querySelectorAll('*')], dst = [c, ...c.querySelectorAll('*')];
      const semPagina = v => v && v.replace(/url\((["']?)[^"')#]*#/g, 'url($1#');   // url("pagina#id") -> url("#id")
      src.slice(0, 400).forEach((s, i) => {
        const k = getComputedStyle(s), d = dst[i];
        d.style.fill = semPagina(k.fill); d.style.stroke = semPagina(k.stroke); d.style.strokeWidth = k.strokeWidth;
        // cores por variável do tema (stop-color: var(--sky-top)): fora da página a variável não existe, vai o valor pronto
        if (s.tagName === 'stop') { d.style.stopColor = k.stopColor; d.style.stopOpacity = k.stopOpacity; }
        if (/^fe(Flood|DropShadow|DiffuseLighting|SpecularLighting)$/.test(s.tagName)) { d.style.floodColor = k.floodColor; d.style.lightingColor = k.lightingColor; }
        // <image href="assets/..."> relativo: guarda o endereço completo (o Ingamen Studio avisa se não der para abrir)
        const href = s.getAttribute('href') || s.getAttribute('xlink:href');
        if (s.tagName === 'image' && href && !/^(data:|#)/.test(href)) { try { d.setAttribute('href', new URL(href, document.baseURI).href); d.removeAttribute('xlink:href'); } catch (e) {} }
      });
      // <use href="#icone">, gradientes e filtros definidos fora deste svg (sprites): copia as definições para dentro
      const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs'), vistos = new Set();
      for (let volta = 0; volta < 3; volta++) {
        let novo = false;
        for (const m of (c.outerHTML + defs.innerHTML).matchAll(/(?:href="#|url\(["']?#)([^"')\s]+)/g)) {
          const id = m[1]; if (vistos.has(id)) continue; vistos.add(id);
          const alvo = document.getElementById(id); if (!alvo || el.contains(alvo)) continue;
          defs.appendChild(alvo.cloneNode(true)); novo = true;
        }
        if (!novo) break;
      }
      if (defs.childNodes.length) c.insertBefore(defs, c.firstChild);
      c.setAttribute('width', '100%'); c.setAttribute('height', '100%'); c.removeAttribute('class');
      const cc = col(cs.color);
      push(Object.assign({kind: 'svg', tag: 'div', name: 'svg'}, box(r), {p: {svg: c.outerHTML, color: cc ? cc.css : '#111827'}}));
      return;
    }
    if (tag === 'IFRAME') { if (shown) push(Object.assign({kind: 'box', tag: 'div', name: 'iframe (não capturado)'}, box(r), {p: {fill: {type: 'solid', c1: '#e5e7eb'}}})); return; }
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      if (!shown || el.type === 'hidden') return;
      const d = deco(cs, r);
      if (el.type === 'checkbox' || el.type === 'radio') {
        push(Object.assign({kind: 'box', tag: 'div', name: el.type}, box(r), {p: Object.assign({borderW: 1.5, borderC: '#6b7280', radius: el.type === 'radio' ? 999 : 3, fill: {type: 'solid', c1: el.checked ? '#6366f1' : '#ffffff'}}, d.has ? d.p : {})}));
        return;
      }
      const text = tag === 'SELECT' ? (el.selectedOptions[0] ? el.selectedOptions[0].text : '') : (el.value || el.placeholder || '');
      const tp = textProps(cs);
      if (!el.value && el.placeholder) {
        // nem todo navegador devolve o estilo do ::placeholder: se vier igual ao texto, usa o texto mais apagado (como o padrão)
        const pc = col(getComputedStyle(el, '::placeholder').color), tc = col(cs.color);
        if (pc && tc && pc.css !== tc.css) tp.color = pc.css;
        else if (tc) { const n = parseInt(tc.hex.slice(1), 16); tp.color = `rgba(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255}, ${Math.round(tc.a * .55 * 100) / 100})`; }
      }
      push(Object.assign({kind: 'input', tag: 'div', name: nm('campo', text)}, box(r), {p: Object.assign(d.p, tp,
        {text, pad: Math.round(parseFloat(cs.paddingLeft) || 0), align: 'left', valign: tag === 'TEXTAREA' ? 'start' : 'center', password: el.type === 'password'},
        tag === 'TEXTAREA' && parseFloat(cs.paddingTop) ? {padT: Math.round(parseFloat(cs.paddingTop))} : {})}));
      return;
    }
    const d = deco(cs, r), leaf = !inText && !invis && isTextLeaf(el) && !linhaMista(el, cs), text = leaf ? el.innerText.trim() : '';
    // degradê com background-clip: text num pai: o texto transparente dos filhos herda o fundo
    if (cf0 && !d.p.fill && col(cs.webkitTextFillColor || cs.color)?.a === 0) { d.p.fill = cf0; d.p.bgClip = 'text'; }
    let merged = false;
    if (shown && text) {
      const rg = document.createRange(); rg.selectNodeContents(el);
      const tr = rg.getBoundingClientRect(), tp = textProps(cs), rico = ricoDe(el, cs);
      if (rico) tp.html = rico;   // trechos com negrito/itálico/cor dentro do texto
      if (tr.height < lineH(cs) * 1.5) tp.nowrap = true;   // era uma linha só: não deixa quebrar
      const centered = Math.abs((tr.left + tr.right) / 2 - (r.left + r.right) / 2) < 3 && Math.abs((tr.top + tr.bottom) / 2 - (r.top + r.bottom) / 2) < 3;
      const ta = cs.textAlign, align = ta === 'center' ? 'center' : (ta === 'right' || ta === 'end') ? 'right' : ta === 'justify' ? 'justify' : 'left';
      if (d.has && centered) { // botões, badges: uma peça só com texto centralizado
        place({kind: 'text', tag: TAGS[tag] || 'div', name: nm(tag, text), p: Object.assign(d.p, tp, {text, align: 'center', valign: 'center'})}, el, r, rot);
      } else if (d.p.bgClip && !rot) { // texto em degradê (background-clip: text): o fundo só existe dentro das letras
        const b = box(tr); b.w = r1(b.w + 4); if (align === 'center') b.x -= 2; if (align === 'right') b.x -= 4;
        push(Object.assign({kind: 'text', tag: TAGS[tag] || 'div', name: nm(tag, text)}, b, {p: Object.assign(d.p, tp, {text, align, valign: 'start'})}));
      } else {
        if (d.has) place({kind: 'box', tag: 'div', name: nm(tag, 'fundo'), p: d.p}, el, r, rot);
        if (rot) { // texto girado: usa a caixa do elemento e o recuo do padding
          place({kind: 'text', tag: TAGS[tag] || 'div', name: nm(tag, text), p: Object.assign(tp, {text, align, valign: 'center',
            pad: Math.round(parseFloat(cs.paddingLeft) || 0), opacity: d.p.opacity || 1})}, el, r, rot);
        } else {
          const b = box(tr); b.w = r1(b.w + 4); if (align === 'center') b.x -= 2; if (align === 'right') b.x -= 4;
          if (cortarTexto(b, tp, cs, r, clip)) push(Object.assign({kind: 'text', tag: TAGS[tag] || 'div', name: nm(tag, text)}, b,
            {p: Object.assign(tp, {text, align, valign: 'start', opacity: d.p.opacity || 1})}));
        }
      }
      merged = true;
    }
    const cf = d.p.bgClip && !merged ? d.p.fill : cf0;   // fundo recortado pelo texto dos filhos: não vira caixa
    if (shown && d.has && !merged && !(d.p.bgClip && cf === d.p.fill)) place({kind: 'box', tag: 'div', name: nm(tag, ''), p: d.p}, el, r, rot);
    // Texto solto ao lado de filhos em bloco (<div>Olá <div>…</div></div>): cada pedaço vira um texto
    if (shown && !leaf && !inText && !rot) for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.textContent.trim()) continue;
      const rg = document.createRange(); rg.selectNodeContents(n);
      const tr = rg.getBoundingClientRect(); if (tr.width < .5 || tr.height < .5) continue;
      const tp = textProps(cs), t = n.textContent.replace(/\s+/g, ' ').trim(), b = box(tr); b.w = r1(b.w + 4);
      if (tr.height < lineH(cs) * 1.5) tp.nowrap = true;
      if (cortarTexto(b, tp, cs, r, clip)) push(Object.assign({kind: 'text', tag: 'span', name: nm('texto', t)}, b, {p: Object.assign(tp, {text: t, align: 'left', valign: 'start', opacity: d.p.opacity || 1})}));
    }
    if (shown && !rot) d.lines.forEach(push);
    if (shown) { pseudo(el, r, rot, '::before'); pseudo(el, r, rot, '::after'); }
    // Recorte: filhos fora de um container com overflow escondido não aparecem
    let c = clip;
    if (cs.position === 'fixed') c = {l: -Infinity, t: -Infinity, r: Infinity, b: Infinity};
    if (!rot && (cs.overflowX !== 'visible' || cs.overflowY !== 'visible')) c = {l: Math.max(c.l, r.left), t: Math.max(c.t, r.top), r: Math.min(c.r, r.right), b: Math.min(c.b, r.bottom)};
    const op = op0 * (+cs.opacity || 1);   // a opacidade do pai vale para os filhos
    for (const ch of el.children) walk(ch, c, inText || leaf, rot, sc, zp, op, cf);
    if (el.shadowRoot) for (const ch of el.shadowRoot.children) walk(ch, c, inText || leaf, rot, sc, zp, op, cf);
  }

  const page = {l: -sx, t: -sy, r: W - sx, b: H - sy};
  for (const ch of document.body.children) walk(ch, page, false, 0, 1, [], +getComputedStyle(document.body).opacity || 1);
  // Papel de parede em html::before ou body::before (LoLdle): fica fora dos elementos que walk() percorre. Preso na
  // janela (fixed), ele aparece na página toda, então cobre a altura inteira da tela.
  for (const e of [de, document.body]) for (const which of ['::before', '::after']) {
    const ps = getComputedStyle(e, which); if (!temPseudo(ps) || !cobre(ps)) continue;
    const alto = ps.position === 'fixed' ? H : Math.min(H, parseFloat(ps.height) || H), d = deco(ps, {left: -sx, top: -sy, width: W, height: alto}); if (!d.has) continue;
    HREF = ''; K = 1; OPA = 1; ZP = ps.zIndex === 'auto' ? [] : [+ps.zIndex];
    push({kind: 'box', tag: 'div', name: 'fundo da página', x: 0, y: 0, w: W, h: alto, p: d.p});
    if (which === '::before' && out[out.length - 1]?.name === 'fundo da página') out[out.length - 1]._i -= 1e6;   // vem antes do conteúdo
  }
  out.sort(zcmp).forEach(o => { delete o._z; delete o._i; });
  let fill = {type: 'solid', c1: '#ffffff'};
  for (const e of [document.body, de]) { const d = deco(getComputedStyle(e), e.getBoundingClientRect()); if (d.p.fill) { fill = d.p.fill; break; } }
  // Fontes: folhas de estilo de fontes externas (Google Fonts etc.) vão junto
  const SERV = /fonts\.(googleapis|bunny)|use\.typekit|fontshare/i;
  const fontLinks = [...document.querySelectorAll('link[rel~="stylesheet"]')].map(l => l.href).filter(h => SERV.test(h));
  // @import de fontes dentro do CSS e @font-face próprios da página (com endereço absoluto ou embutido)
  const fontFaces = []; let tamFontes = 0;
  const absUrl = (css, base) => css.replace(/url\((["']?)([^"')]+)\1\)/g, (m, q, u) => { try { return `url("${new URL(u, base).href}")`; } catch (e) { return m; } });
  function regras(lista, base, nivel){
    for (const rg of lista) {
      if (rg instanceof CSSImportRule) { if (SERV.test(rg.href)) fontLinks.push(new URL(rg.href, base).href); else if (nivel < 3) try { regras(rg.styleSheet.cssRules, rg.styleSheet.href || base, nivel + 1); } catch (e) {} }
      else if (rg instanceof CSSFontFaceRule) {
        const t = absUrl(rg.cssText, base);
        if (/url\(\s*(?!["']?(?:https:|data:))/i.test(t) || t.length > 1.2e6 || tamFontes + t.length > 2.5e6 || fontFaces.includes(t)) continue;
        fontFaces.push(t); tamFontes += t.length;
      } else if (rg.cssRules) try { regras(rg.cssRules, base, nivel); } catch (e) {}
    }
  }
  for (const sh of document.styleSheets) try { regras(sh.cssRules, sh.href || location.href, 0); } catch (e) {}   // folhas de outro domínio não deixam ler

  const json = JSON.stringify({editorTelasCaptura: 1, url: location.href, base: document.querySelector('base[href]') ? document.baseURI : undefined, fontLinks: [...new Set(fontLinks)], fontFaces, limite: out.length >= MAX, perdidas: [...perdidas].slice(0, 50), screen: {name: document.title || location.hostname, w: W, h: H, fill, els: out}});
  if (opts.baixar === false) return json;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], {type: 'application/json'}));
  a.download = 'captura-' + (location.hostname + location.pathname).replace(/[^a-z0-9]+/gi, '-').replace(/-+$/, '') + '.json';
  document.body.appendChild(a); a.click(); a.remove();
  try { navigator.clipboard.writeText(json).catch(() => {}); } catch (e) {}
  const n = document.createElement('div');
  n.textContent = '✓ ' + out.length + ' elementos capturados' + (out.length >= MAX ? ' (limite atingido)' : '') + '. Arquivo baixado e copiado — importe no editor.';
  n.style.cssText = 'position:fixed;z-index:2147483647;top:16px;right:16px;background:#111827;color:#fff;font:14px system-ui,sans-serif;padding:12px 16px;border-radius:10px;box-shadow:0 10px 30px rgba(0,0,0,.4)';
  document.body.appendChild(n); setTimeout(() => n.remove(), 6000);
  return out.length;
}
