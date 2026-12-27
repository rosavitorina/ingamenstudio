/* =====================================================================
   TEMPLATES
   ===================================================================== */
function mkEl(key, o, p = {}){ const {el} = createEl(key); Object.assign(el, o); Object.assign(el.p, p); if (p.fill) el.p.fill = Object.assign(clone(BASE.fill), p.fill); if (p.shadow) el.p.shadow = Object.assign(clone(BASE.shadow), p.shadow); return el; }
function tplLogin(){
  const s = newScreen('Login', 390, 844); s.fill = grad('#eef2ff', '#ffffff', 180);
  const home = newScreen('Início', 390, 844); home.fill = solid('#f8fafc');
  s.els = [
    mkEl('shape:blob', {name:'Blob decorativo', x:200, y:-90, w:300, h:300}, {opacity:.9, blob:'58% 42% 35% 65% / 55% 38% 62% 45%'}),
    mkEl('shape:ellipse', {name:'Círculo', x:-60, y:120, w:140, h:140}, {fill:grad('#06b6d4','#3b82f6'), opacity:.25}),
    mkEl('c:h1', {name:'Título', x:28, y:240, w:334, h:44}, {text:'Bem-vindo de volta', size:30}),
    mkEl('c:p', {name:'Subtítulo', x:28, y:290, w:334, h:24}, {text:'Entre para continuar', valign:'center'}),
    mkEl('c:input', {name:'Campo e-mail', x:28, y:350, w:334, h:54}),
    mkEl('c:pass', {name:'Campo senha', x:28, y:416, w:334, h:54}),
    mkEl('c:btn', {name:'Botão entrar', x:28, y:498, w:334, h:54}, {text:'Entrar', link:home.id}),
    mkEl('c:link', {name:'Esqueci a senha', x:28, y:570, w:334, h:22}, {text:'Esqueci minha senha', align:'center'}),
  ];
  home.els = [
    mkEl('c:appbar', {name:'Barra superior', x:0, y:0, w:390, h:96}, {text:'Início', valign:'end', size:24, weight:700, fill:grad('#5c0f2e','#8a1f4f')}),
    mkEl('c:card', {name:'Card', x:20, y:120, w:350, h:170}),
    mkEl('c:h2', {name:'Card título', x:40, y:140, w:300, h:30}, {text:'Olá! 👋'}),
    mkEl('c:p', {name:'Card texto', x:40, y:176, w:300, h:66}, {text:'Este é o protótipo. O botão “Entrar” da tela de login traz até aqui.'}),
    mkEl('c:tabbar', {name:'Barra inferior', x:0, y:776, w:390, h:68}),
    mkEl('icon:home', {name:'Ícone início', x:64, y:796, w:28, h:28}, {color:'#5c0f2e'}),
    mkEl('icon:search', {name:'Ícone busca', x:181, y:796, w:28, h:28}, {color:'#9ca3af'}),
    mkEl('icon:user', {name:'Ícone perfil', x:298, y:796, w:28, h:28}, {color:'#9ca3af'}),
  ];
  home.els.forEach(e => { if (e.name === 'Ícone início') e.p.link = s.id; });
  project.screens.push(home);
  return s;
}
function tplLanding(){
  const s = newScreen('Landing', 1440, 900); s.fill = solid('#0b0d17');
  s.els = [
    mkEl('shape:blob', {name:'Blob 1', x:900, y:120, w:560, h:560}, {opacity:.55, blob:'62% 38% 46% 54% / 44% 56% 44% 56%', fill:grad('#5c0f2e','#ff4f9a')}),
    mkEl('shape:blob', {name:'Blob 2', x:1100, y:420, w:360, h:360}, {opacity:.45, fill:grad('#06b6d4','#3b82f6')}),
    mkEl('c:navbar', {name:'Navbar', x:0, y:0, w:1440, h:80}, {text:'◆ Marca', fill:solid('#0b0d17'), color:'#ffffff', pad:80, shadow:{on:false}}),
    mkEl('c:link', {name:'Menu Produto', x:980, y:29, w:90, h:22}, {text:'Produto', color:'#c7d2fe'}),
    mkEl('c:link', {name:'Menu Preços', x:1080, y:29, w:90, h:22}, {text:'Preços', color:'#c7d2fe'}),
    mkEl('c:pill', {name:'Botão topo', x:1220, y:20, w:140, h:40}, {text:'Começar', fill:solid('#ffffff'), color:'#0b0d17'}),
    mkEl('c:label', {name:'Selo', x:80, y:250, w:300, h:20}, {text:'Novo · versão 2.0', color:'#a5b4fc'}),
    mkEl('c:h1', {name:'Título hero', x:80, y:285, w:720, h:180}, {text:'Crie telas lindas em minutos', size:76, lh:1.05, color:'#ffffff', valign:'start'}),
    mkEl('c:p', {name:'Texto hero', x:80, y:490, w:560, h:60}, {text:'Arraste, personalize e exporte HTML limpo. Sem build, direto no navegador.', size:19, color:'#9ca3af'}),
    mkEl('c:btn', {name:'CTA', x:80, y:590, w:220, h:56}, {text:'Experimentar grátis'}),
    mkEl('c:btn3', {name:'CTA secundário', x:316, y:590, w:180, h:56}, {text:'Ver demo', borderC:'#4b5563', color:'#ffffff'}),
    mkEl('c:glass', {name:'Card vidro', x:960, y:330, w:380, h:230}, {opacity:1, fill:solid('#ffffff'), glass:20}),
  ];
  s.els.at(-1).p.fill = {type:'linear', c1:'#ffffff', c2:'#ffffff', angle:135};
  s.els.at(-1).p.opacity = .18;
  return s;
}


// fontes que não se pede ao Google: genéricas e as do sistema (js/dados.js)
const GENERIC = new RegExp('^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-\\w+|-apple-system|BlinkMacSystemFont|Helvetica Neue|' +
  Object.keys(SISTEMA_FONTES).join('|') + ')$', 'i');
// Remove scripts e atributos de evento de SVGs vindos de outra página
// Lido com o analisador de HTML: o SVG vem do outerHTML da página, que pode ter &nbsp; e outras entidades que o
// analisador de XML recusa (aí o SVG inteiro sumia da importação).
// O navegador ignora espaço e controle dentro do esquema ("java\tscript:"); por isso compara sem eles
const urlPerigosa = v => /^(?:javascript|vbscript):|^data:text\/html/i.test(String(v).replace(/[\s\u0000-\u001f]/g, ''));
/* <style> de um SVG vale para a página inteira do Studio, e um seletor como :root:has(...) testaria o que está na tela
   (e mandaria a resposta por url() ou por uma fonte). Por isso as regras viram style="" de cada nó aqui, no documento
   solto do DOMParser, onde não há página para testar, e o <style> sai. Fica só declaração sem endereço de fora. */
/* Valor que muda com o contexto do Studio (zoom e gaveta são variáveis herdadas, a janela entra por vw/cq em calc): com
   ele o navegador escolheria QUAL imagem pedir, e o pedido contaria o que a pessoa faz. Fica de fora em todo CSS que vem
   de fora: var(), env(), attr(), if(), light-dark() (tema claro/escuro do sistema) e image-set() com conta dentro (só
   densidade fixa, 1x/2x, fica). */
const temIf = v => /(^|[^\w-])(?:var|env|attr|if|light-dark)\s*\(/i.test(v) || (/image-set\s*\(/i.test(v) && /(^|[^\w-])(?:calc|min|max|clamp|round|mod|rem|sign|abs)\s*\(/i.test(v));
const CSS_FORA = /(^|[^\w-])if\s*\(|url\(\s*(?!["']?(?:data:|#))|image-set\(|image\(|cross-fade\(|element\(|var\(|env\(|attr\(|\\/i;
// Especificidade simples (ids, classes/atributos/pseudo, tipos) para a regra mais forte vencer, como no CSS
function especificidade(sel){
  const t = sel.replace(/::?[\w-]+\(([^()]*)\)/g, ' $1 ');
  return [(t.match(/#[\w-]+/g) || []).length, (t.match(/\.[\w-]+|\[[^\]]*\]|:[\w-]+/g) || []).length,
    (t.replace(/#[\w-]+|\.[\w-]+|\[[^\]]*\]|:[\w-]+/g, ' ').match(/[a-z][\w-]*/gi) || []).length];
}
const partesDoSeletor = sel => { const out = []; let nivel = 0, atual = '';
  for (const c of sel) { if (c === '(' || c === '[') nivel++; if (c === ')' || c === ']') nivel--; if (c === ',' && !nivel) { out.push(atual); atual = ''; } else atual += c; }
  return [...out, atual].map(x => x.trim()).filter(Boolean); };
function estiloEmLinha(root){
  const estilos = [...root.querySelectorAll('style')], porNo = new Map();   // nó -> [{peso, ordem, decl}]
  let ordem = 0;
  estilos.forEach(st => {
    const folha = new CSSStyleSheet();
    try { folha.replaceSync(st.textContent); } catch { return; }
    for (const r of folha.cssRules) {
      if (!(r instanceof CSSStyleRule) || r.cssRules?.length) continue;   // @media, @font-face, @keyframes, aninhadas: fora
      // @keyframes não fica (seria global), então animation-* também sai: sem ele o desenho só ficaria parado no meio
      const decl = [...r.style].filter(k => !k.startsWith('--') && !/^animation/.test(k) && !CSS_FORA.test(r.style.getPropertyValue(k)))
        .map(k => `${k}: ${r.style.getPropertyValue(k)}${r.style.getPropertyPriority(k) ? ' !important' : ''}`);
      if (!decl.length) continue;
      for (const parte of partesDoSeletor(r.selectorText)) {
        let alvos; try { alvos = [root, ...root.querySelectorAll(parte)].filter(n => n.matches(parte)); } catch { continue; }
        const peso = especificidade(parte), o = ordem++;
        alvos.forEach(n => porNo.set(n, [...(porNo.get(n) || []), {peso, o, decl}]));
      }
    }
  });
  // a regra mais específica vence; empate, a de baixo; o style="" do próprio nó vence todas
  const cmp = (a, b) => a.peso[0] - b.peso[0] || a.peso[1] - b.peso[1] || a.peso[2] - b.peso[2] || a.o - b.o;
  porNo.forEach((lista, n) => n.setAttribute('style', lista.sort(cmp).flatMap(x => x.decl).join('; ') + (n.getAttribute('style') ? '; ' + n.getAttribute('style') : '')));
  estilos.forEach(st => st.remove());
}
function cleanSVG(s){
  const body = new DOMParser().parseFromString('<!doctype html><body>' + String(s), 'text/html').body, root = body.firstElementChild;
  if (!root || root.nodeName.toLowerCase() !== 'svg' || body.children.length !== 1) return '';
  root.querySelectorAll('script,foreignObject').forEach(n => n.remove());
  // <desc> e <title> aceitam HTML comum dentro (<link>, <iframe>…): fica só o que é SVG de verdade
  root.querySelectorAll('*').forEach(n => { if (n.namespaceURI !== 'http://www.w3.org/2000/svg') n.remove(); });
  estiloEmLinha(root);
  // animar um href para javascript: também roda script ao clicar no HTML publicado
  root.querySelectorAll('animate,set').forEach(n => { if (/href/i.test(n.getAttribute('attributeName') || '')) n.remove(); });
  // begin/end de animação podem ouvir qualquer elemento da página ("ghTok.focus"): só tempo e evento do próprio elemento
  // (sem o begin ela começaria sozinha; por isso a animação inteira sai). Vale: tempo (2s, .5s, 00:00:01), indefinite,
  // evento do próprio elemento e "id.begin"/"id.end" de outra animação do mesmo SVG (spinners encadeados).
  const N = '\\d*\\.?\\d+', DUR = `(?:\\d+:)?\\d{1,2}:\\d{2}(?:\\.\\d+)?|${N}(?:ms|s|min|h)?`, DESLOC = `(?:\\s*[+-]\\s*(?:${DUR}))?`;
  const EVENTO = 'click|dblclick|mouse(?:over|out|down|up|enter|leave|move)|focus(?:in|out)?|blur';
  const valeTempo = v => v.split(';').every(t => { t = t.trim(); if (!t) return true;
    if (new RegExp(`^(?:[+-]?(?:${DUR})|indefinite|(?:${EVENTO})${DESLOC})$`, 'i').test(t)) return true;
    const m = t.match(new RegExp(`^([\\w-]+)\\.(?:begin|end)${DESLOC}$`, 'i'));
    return !!m && !!root.querySelector(`[id="${CSS.escape(m[1])}"]`); });
  root.querySelectorAll('animate,set,animateTransform,animateMotion,animateColor,discard').forEach(n => {
    if (['begin', 'end'].some(a => n.hasAttribute(a) && !valeTempo(n.getAttribute(a)))) n.remove();
  });
  // ids do SVG ganham "sv-": um <g id="mbox"> tomaria o lugar de uma peça do Studio no getElementById/querySelector
  const novos = new Map();
  root.querySelectorAll('[id]').forEach(n => { if (!n.id.startsWith('sv-')) { novos.set(n.id, 'sv-' + n.id); n.id = 'sv-' + n.id; } });
  if (novos.size) [root, ...root.querySelectorAll('*')].forEach(n => [...n.attributes].forEach(a => {
    let v = a.value.replace(/url\(\s*(["']?)#([^"')\s]+)\1\s*\)/g, (m, q, id) => novos.has(id) ? `url(${q}#${novos.get(id)}${q})` : m)
      .replace(/^#(.+)$/, (m, id) => /href$/i.test(a.name) && novos.has(id) ? '#' + novos.get(id) : m);
    if (a.name === 'begin' || a.name === 'end') v = v.replace(/([\w-]+)(\.(?:begin|end))/g, (m, id, r) => novos.has(id) ? novos.get(id) + r : m);
    if (/^aria-(labelledby|describedby)$/.test(a.name)) v = v.split(/\s+/).map(id => novos.get(id) || id).join(' ');
    if (v !== a.value) a.value = v;
  }));
  [root, ...root.querySelectorAll('*')].forEach(n => [...n.attributes].forEach(a => {
    if (/^on/i.test(a.name) || urlPerigosa(a.value)) return n.removeAttribute(a.name);
    if (!temIf(a.value)) return;
    if (a.name !== 'style') return n.removeAttribute(a.name);
    // no style="" sai só a declaração dinâmica (um fill: var(--marca) não leva o resto junto)
    const d = document.createElement('i').style; d.cssText = a.value;
    const fica = [...d].filter(k => !temIf(d.getPropertyValue(k))).map(k => `${k}: ${d.getPropertyValue(k)}${d.getPropertyPriority(k) ? ' !important' : ''}`);
    fica.length ? n.setAttribute('style', fica.join('; ')) : n.removeAttribute('style');
  }));
  // animação que aponta para um elemento fora deste SVG passaria a mexer (e ouvir) nele: sai
  root.querySelectorAll('animate,set,animateTransform,animateMotion,animateColor,discard').forEach(n => {
    const alvo = (n.getAttribute('href') || n.getAttribute('xlink:href') || '').trim();
    if (alvo && !(alvo.startsWith('#') && root.querySelector(`[id="${CSS.escape(alvo.slice(1))}"]`))) n.remove();
  });
  return root.outerHTML;
}
// Valor de CSS vindo de outra página: < > { } não podem sair do valor. Em vez de apagar (o que quebrava
// fundos com SVG embutido, ex.: url("data:image/svg+xml,<svg ...>")), vira %XX, que vale dentro de url().
const cleanCSS = s => foraDoValor(String(s || '').replace(/[<>{}]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase()));
/* O valor final passa pelo próprio navegador: CSS.supports recusa um ";" solto e uma quebra de linha dentro de aspas,
   coisa que uma varredura à mão não pega em todos os casos. Ele fecha sozinho "(" e "[" deixados abertos no fim, e aí
   o resto do style="" seria engolido: por isso balanceado() antes. */
const cssFundo = v => { const c = cleanCSS(v); return c && balanceado(c) && !temIf(c) && CSS.supports('background', c) ? c : ''; };
const cssMascara = v => { const c = cleanCSS(v); return c && balanceado(c) && !temIf(c) && (CSS.supports('mask', c) || CSS.supports('-webkit-mask', c)) ? c : ''; };
// ";" e "\" fora de aspas e parênteses abririam outra declaração (position:fixed por cima da tela); dentro de url("data:…;base64") ficam
function foraDoValor(s){
  let out = '', nivel = 0, aspa = '';
  for (const c of s) {
    if (aspa) { if (c === aspa) aspa = ''; out += c; continue; }
    if (c === '"' || c === "'") aspa = c; else if (c === '(') nivel++; else if (c === ')') nivel = Math.max(0, nivel - 1);
    else if (!nivel && (c === ';' || c === '\\')) continue;
    out += c;
  }
  return out.replace(/\/\*/g, '');
}
// @font-face trazido da captura: uma regra só, sem nada que feche o <style>
/* @font-face trazido da captura: refeito pelo navegador só com os campos que desenham a fonte. Sem unicode-range (com uma
   fonte por letra, os pedidos diriam quais letras aparecem na tela do Studio), escrito de qualquer jeito (unicod\65-range). */
const FACE_CAMPOS = ['font-family', 'src', 'font-weight', 'font-style', 'font-stretch', 'font-display', 'size-adjust', 'ascent-override',
  'descent-override', 'line-gap-override', 'font-feature-settings', 'font-variation-settings'];
/* Nomes que uma face de fora não pode usar: qualquer família que o Studio desenha por conta própria (uma face com um
   desses nomes trocaria o desenho da interface e carregaria ao abrir o seletor). As do seletor e as reservas de cada
   uma saem dos próprios dados; as da interface ficam aqui (a página aberta por file:// não lê as próprias folhas) e
   test/estudio-seguranca.test.js confere esta lista contra editor-telas/estilo.css e marca/tema.css. */
const FONTES_DA_INTERFACE = ['inter', 'jetbrains mono', 'space mono', 'ui-monospace', 'consolas', 'courier prime logo', 'courier new',
  'segoe ui emoji', 'apple color emoji', 'noto color emoji', 'system-ui', 'sans-serif', 'serif', 'monospace', 'cursive', 'fantasy', 'emoji'];
let familiasProtegidas = null;
function familiaProtegida(nome){
  familiasProtegidas ||= new Set([...FONTES_DA_INTERFACE, ...Object.keys(FONTS), ...Object.keys(SISTEMA_FONTES),
    ...Object.values(SISTEMA_FONTES).flatMap(v => v.split(','))].map(x => x.replace(/["']/g, '').trim().toLowerCase()).filter(Boolean));
  return familiasProtegidas.has(nome);
}
function cleanFontFace(s){
  if (typeof s !== 'string' || s.length >= 1.3e6 || !/^@font-face\s*\{[^{}<]*\}$/.test(s.trim())) return null;
  const folha = new CSSStyleSheet(); try { folha.replaceSync(s); } catch { return null; }
  const r = folha.cssRules[0]; if (folha.cssRules.length !== 1 || !(r instanceof CSSFontFaceRule)) return null;
  const d = FACE_CAMPOS.map(k => [k, r.style.getPropertyValue(k)]).filter(([, v]) => v && !/[<{}]/.test(v));
  // uma face com o nome de uma fonte da interface (Inter, JetBrains Mono…) trocaria o desenho das letras do próprio Studio
  const familia = (d.find(([k]) => k === 'font-family') || [, ''])[1].replace(/["']/g, '').trim().toLowerCase();
  // nem com o nome de uma fonte do seletor (ela carregaria ao abrir o seletor e trocaria o desenho dos nomes dele);
  // a versão do Google ou do sistema continua desenhando a captura
  if (familiaProtegida(familia)) return null;
  return d.some(([k]) => k === 'src') && familia ? `@font-face { ${d.map(([k, v]) => `${k}: ${v}`).join('; ')}; }` : null;
}
// Carrega no editor fontes que não estão na lista padrão (se existirem no Google Fonts)
const loadedFonts = new Set();
// Fonte já coberta por um link de fontes trazido da captura?
const decod = h => { try { return decodeURIComponent(h); } catch { return h; } };
const capturedFont = f => (project.fontLinks || []).some(h => decod(h).replace(/\+/g, ' ').includes('family=' + f))
  || (project.fontFaces || []).some(r => r.includes(`"${f}"`) || r.includes(`'${f}'`) || r.includes(`font-family: ${f};`));
// @font-face das capturas (fontes próprias do site) ficam num <style> do editor
function aplicarFontFaces(){
  let st = document.getElementById('fontFaces');
  if (!st) { st = document.createElement('style'); st.id = 'fontFaces'; document.head.appendChild(st); }
  const css = (project.fontFaces || []).join('\n'); if (st.textContent !== css) st.textContent = css;
}
function addFontLink(href){ if (loadedFonts.has(href)) return; loadedFonts.add(href); const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); }
function ensureFonts(){
  (project.fontLinks || []).forEach(addFontLink); aplicarFontFaces();
  project.screens.forEach(s => comPecas(s.els).forEach(el => {
    const f = el.p.font; if (!f || f in FONTS || GENERIC.test(f) || capturedFont(f)) return;
    addFontLink(fontURL([f]));
  }));
}
// Converte uma captura numa tela do projeto (sem adicionar). Devolve null se a captura for inválida.
const KINDS_CAPTURA = new Set(['text', 'input', 'box', 'image', 'svg']);   // os que captura.js gera; o resto é captura feita à mão
function capturaParaTela(data, nome){
  const s = semProto(data).screen;
  if (!s || !Array.isArray(s.els) || !tamanhoOk(s.w, s.h)) return null;
  const scr2 = {id: uid(), name: nome || 'Captura · ' + String(s.name).slice(0, 60), w: Math.round(s.w), h: Math.round(s.h), fill: Object.assign(clone(BASE.fill), s.fill), els: []};
  limparValores(scr2.fill, BASE.fill);
  if (scr2.fill.type === 'raw') scr2.fill.css = cssFundo(scr2.fill.css);
  const links = (Array.isArray(data.fontLinks) ? data.fontLinks : []).filter(fonteConfiavel);
  project.fontLinks = [...new Set([...(project.fontLinks || []), ...links])];
  const faces = (Array.isArray(data.fontFaces) ? data.fontFaces : []).map(cleanFontFace).filter(Boolean);
  if (faces.length) project.fontFaces = [...new Set([...(project.fontFaces || []), ...faces])];
  scr2.els = s.els.filter(e => e && typeof e === 'object' && KINDS_CAPTURA.has(e.kind)).map(e => {
    if (e.p?.shadow && typeof e.p.shadow === 'object' && e.p.shadow.soft === undefined) e.p.shadow.soft = 1;   // captura antiga: sombra exata da página
    const p = mergeP(e.p || {}, isTextual(e));
    if (p.bgClip !== 'text') delete p.bgClip;
    // contorno das letras: só número e cor simples (o valor vai direto para o CSS)
    if (+p.strokeW > 0 && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,]+\))$/i.test(String(p.strokeC ?? ''))) p.strokeW = Math.min(+p.strokeW, 50); else { delete p.strokeW; delete p.strokeC; }
    if (p.vazado !== true) delete p.vazado;
    if (typeof p.html === 'string' && e.kind === 'text') { p.html = limparRico(p.html); if (!temFormatacao(p.html)) delete p.html; } else delete p.html;
    if (p.font) p.font = String(p.font).replace(/[^\w\s-]/g, '').trim() || 'Inter';
    if (p.fill.type === 'raw') p.fill.css = cssFundo(p.fill.css);
    if (p.mask) p.mask = cssMascara(p.mask);
    if (e.kind === 'svg') p.svg = cleanSVG(p.svg);
    // o href cru fica (só não o javascript: e afins) e quem liga é ligarLinks; o vínculo pronto sai logo abaixo
    if (typeof p.href !== 'string' || urlPerigosa(p.href) || p.href.length > VINCULO_MAX) delete p.href;
    return limparElemento({id: uid(), name: String(e.name || e.kind).slice(0, 60), kind: e.kind, tag: /^[a-z][a-z0-9]*$/.test(e.tag) ? e.tag : 'div',
      x: +e.x || 0, y: +e.y || 0, w: +e.w || 1, h: +e.h || 1, hidden: false, locked: false, p});
  });
  if (Array.isArray(data.perdidas)) PERDIDAS.set(scr2, data.perdidas.filter(u => typeof u === 'string' && u.length <= VINCULO_MAX).slice(0, 50));
  if (data.limite) scr2.limite = true;   // a página tinha mais elementos do que a captura guarda
  // vínculo nunca vem pronto de fora (uma captura forjada não chega ligada nem marcada como escolha à mão), nem nas peças
  comPecas(scr2.els).forEach(e => { e.p.link = ''; delete e.p.linkManual; delete e.p.linkSem; });
  if (typeof data.url === 'string' && data.url.length <= VINCULO_MAX) {   // de onde a tela veio: base dos links dela
    let raiz; try { raiz = new URL(data.url).origin + '/'; } catch {}
    scr2.origem = raiz && raiz !== 'null/' ? {url: data.url, raiz} : {url: data.url};
    if (typeof data.base === 'string' && data.base.length <= VINCULO_MAX && data.base !== data.url) scr2.origem.base = data.base;   // <base href> da página
  }
  return scr2;
}
// O que veio na importação fica guardado, intocado, para a prévia comparar (issue #24). Cópia funda: editar a tela
// não mexe no original.
function guardarOriginal(s){ s.original = clone({w: s.w, h: s.h, fill: s.fill, els: s.els}); }
function importCapture(data){
  const scr2 = capturaParaTela(data);
  if (!scr2) return toast('Captura inválida.');
  guardarOriginal(scr2);
  project.screens.push(scr2); ensureFonts(); $('#modal').classList.remove('on');
  const {ligados} = ligarLinks();   // liga os links desta e das outras telas importadas por link ou favorito
  go(scr2.id); commit(); toast(`Página importada: ${scr2.els.length} elementos` + (ligados ? `; ${ligados} elemento(s) ligado(s) a outra tela` : '') + (scr2.limite ? ' (a página é maior que o limite da captura; o fim pode faltar)' : ''));
  avisoImagens();   // imagens que ficaram no projeto original: avisa e oferece buscar na pasta do repositório
}
// A marca numa cor só (a do texto), sem fundo
const MARCA_TINTA = `<svg viewBox="2 1 44 44" aria-hidden="true" focusable="false"><path d="M5 15H20M5 37H39M11 9V43M33 29V43" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><g transform="translate(33 15)" fill="currentColor"><path transform="rotate(0)" d="M0-2 L-2.9-6.6 0-12 2.9-6.6Z"/><path transform="rotate(60)" d="M0-2 L-2.9-6.6 0-12 2.9-6.6Z"/><path transform="rotate(120)" d="M0-2 L-2.9-6.6 0-12 2.9-6.6Z"/><path transform="rotate(180)" d="M0-2 L-2.9-6.6 0-12 2.9-6.6Z"/><path transform="rotate(240)" d="M0-2 L-2.9-6.6 0-12 2.9-6.6Z"/><path transform="rotate(300)" d="M0-2 L-2.9-6.6 0-12 2.9-6.6Z"/></g></svg>`;
function showCapture(){
  $('#mbox').innerHTML = `<div class="mtopo"><b>Importar por link</b><button data-act="close">Fechar</button></div>
    <p class="lead">Cole o endereço de uma página publicada. O Studio abre a página e traz o que aparece nela como uma tela para editar.</p>
    <div class="linha"><label class="campo cresce"><span>Endereço da página</span><input id="linkUrl" type="url" inputmode="url" placeholder="https://site.com/pagina" aria-describedby="linkResto" autocomplete="off" spellcheck="false" autocapitalize="off"></label>
      <label class="campo"><span>Tamanho da tela</span><select id="linkLarg"><option value="1280">Computador</option><option value="390">Celular</option></select></label>
      <button class="pri" id="linkBtn" data-act="implink">Importar</button></div>
    <div id="linkResto" class="hint" role="status" aria-live="polite"></div>
    <h3>Bom saber</h3>
    <ul class="notas">
      <li>Funciona com páginas abertas a todos. Páginas com login não entram.</li>
      <li>São até 10 importações por dia, porque a página é aberta num navegador do servidor do Studio (o resto do Studio roda só no seu aparelho).</li>
      <li>A tela vem como uma “foto” editável: você muda textos, cores e posições, mas o JavaScript da página não vem.</li>
    </ul>`;
  $('#linkUrl').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); linkImportar(); } });
  linkRestantes();
  $('#modal').classList.add('on');
}
function showNavegar(){
  const href = 'javascript:' + encodeURIComponent('(' + capturaPagina.toString() + ')()');
  $('#mbox').innerHTML = `<div class="mtopo"><b data-foco tabindex="-1">Navegar e capturar</b><button data-act="close">Fechar</button></div>
    <p class="lead">Traga uma tela do jeito que ela estiver na hora. Por exemplo: com um menu aberto, em outra aba ou com o carrinho cheio. Funciona no computador.</p>
    <ol class="passos">
      <li><h3>Guarde o botão nos favoritos</h3>
        <p>Só na primeira vez: arraste o botão abaixo para a barra de favoritos do navegador.</p>
        <a class="bm" id="bmLink" href="${href}">${MARCA_TINTA}<span class="bm-flor">✿ </span>CAPTURAR</a>
        <p class="hint">A barra não aparece? Aperte Ctrl+Shift+B (no Mac, ⌘+Shift+B).</p></li>
      <li><h3>Abra o site e deixe a tela como você quer</h3>
        <p>Clique, abra menus, troque de aba. Role a página até o fim antes de capturar, para as imagens carregarem.</p></li>
      <li><h3>Clique em CAPTURAR nos favoritos</h3>
        <p>O navegador baixa um arquivo com nome <code>captura-….json</code> e também copia o conteúdo dele.</p></li>
      <li><h3>Volte aqui e traga a captura</h3>
        <p>Escolha o arquivo que foi baixado:</p>
        <button class="pri" data-act="impfile">Escolher o arquivo da captura</button>
        <label class="campo"><span>Ou cole aqui (Ctrl+V) o que foi copiado</span><textarea id="capPaste" class="curta"></textarea></label>
        <button data-act="imppaste">Importar o que colei</button></li>
    </ol>
    <p class="hint">A tela vem como uma “foto” editável: você muda textos, cores e posições, mas o JavaScript da página não vem.</p>`;
  $('#bmLink').onclick = e => { e.preventDefault(); toast('Arraste o botão para a barra de favoritos — não clique aqui.'); };
  $('#modal').classList.add('on');
}
