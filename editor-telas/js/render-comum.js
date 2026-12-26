/* =====================================================================
   RENDERIZAÇÃO COMPARTILHADA (editor e export usam as MESMAS funções)
   ===================================================================== */
// Conversão padrão do CSS: 96 px por polegada (régua e PNG em tamanho real)
const PX_POR = {px: 1, cm: 96 / 2.54, pol: 96};
const JUST = {left:'flex-start', center:'center', right:'flex-end'};
const ALIGNV = {start:'flex-start', center:'center', end:'flex-end'};

/* Lista de declarações CSS do elemento (fonte única de verdade do visual) */
function elDecl(el){
  const p = el.p, d = [`left: ${R(el.x)}px`, `top: ${R(el.y)}px`, `width: ${R(el.w)}px`, `height: ${R(el.h)}px`, 'display: flex'];
  const bg = fillCSS(p.fill), noConteudo = bg && pintaConteudo(el), vazado = !!p.vazado && isTextual(el);   // letra vazada: só o contorno, sem miolo
  if (bg && !noConteudo) d.push(`background: ${bg}`);
  if (noConteudo && isTextual(el) && !vazado) d.push(`background: ${bg}`, '-webkit-background-clip: text', 'background-clip: text', '-webkit-text-fill-color: transparent');   // texto em degradê
  d.push(`color: ${p.color}`);
  if (isTextual(el)) {
    d.push(`font-family: ${pilhaFonte(p.font)}`, `font-size: ${p.size}px`, `font-weight: ${p.weight}`, `line-height: ${p.lh}`,
      `text-align: ${p.align}`, `justify-content: ${JUST[p.align] || 'flex-start'}`, `align-items: ${ALIGNV[p.valign] || 'center'}`,
      p.nowrap ? 'white-space: pre' : 'white-space: pre-wrap', 'overflow-wrap: anywhere');
    if (p.ls) d.push(`letter-spacing: ${p.ls}px`);
    if (p.italic) d.push('font-style: italic');
    if (p.upper) d.push('text-transform: uppercase');
    if (p.underline) d.push('text-decoration: underline');
    if (p.strokeW > 0) d.push(`-webkit-text-stroke: ${p.strokeW}px ${p.strokeC || p.color}`);   // contorno das letras
    if (vazado) d.push('-webkit-text-fill-color: transparent');
    if (p.clip) d.push('overflow: hidden');   // corta o texto que passa da caixa (ex.: bloco de código com altura máxima)
  } else if (el.kind === 'progress') d.push('align-items: stretch', 'justify-content: flex-start', 'overflow: hidden');
  else d.push('align-items: center', 'justify-content: center');
  if (el.kind === 'image') d.push('overflow: hidden');
  if (p.pad || p.padT) d.push(`padding: ${p.padT || 0}px ${p.pad || 0}px 0`);   // padT: recuo de cima (caixa de texto de várias linhas capturada)
  if (el.kind === 'shape' && p.shape === 'ellipse') d.push('border-radius: 50%');
  else if (el.kind === 'shape' && p.shape === 'blob') d.push(`border-radius: ${p.blob}`);
  else if (p.radius) d.push(`border-radius: ${p.radius}px`);
  if (p.borderW) d.push(`border: ${p.borderW}px ${p.borderS} ${p.borderC}`);
  d.push(...efeitosDecl(p));
  if (el.kind === 'shape') { const c = clipFor(p); if (c) d.push(`clip-path: ${c}`); }
  d.push(...transformDecl(p));
  return d;
}

/* Preenchimento no conteúdo (p.bgClip = 'text'): pinta as letras, o desenho da imagem, o ícone ou o SVG, não a caixa.
   Texto usa background-clip; o resto vira uma camada da cor/gradiente recortada pelo próprio desenho (máscara de alfa). */
const PINTA_KINDS = ['text', 'image', 'icon', 'svg'];   // onde o Inspetor oferece "Pintar: só o texto/desenho"
const pintaConteudo = el => el.p.bgClip === 'text' && (isTextual(el) || (el.kind === 'image' && !!el.p.src) || el.kind === 'icon' || (el.kind === 'svg' && !!el.p.svg));
const AJUSTE_MASCARA = {cover: 'cover', contain: 'contain', fill: '100% 100%'};
const svgURL = svg => `url("data:image/svg+xml,${encodeURIComponent(/xmlns=/.test(svg) ? svg : svg.replace(/<svg/, '<svg xmlns="http://www.w3.org/2000/svg"'))}")`;
function mascaraConteudo(el){
  const p = el.p;
  if (el.kind === 'image') return `url("${p.src}") center / ${AJUSTE_MASCARA[p.fit] || 'contain'} no-repeat`;
  if (el.kind === 'icon') return svgURL(`<svg viewBox="0 0 24 24" fill="${p.filled ? '#000' : 'none'}" stroke="#000" stroke-width="${p.sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[p.icon] || ''}</svg>`) + ' center / 100% 100% no-repeat';
  return svgURL(p.svg) + ' center / 100% 100% no-repeat';
}
const camadaPintada = el => `<div style="${esc(`width: 100%; height: 100%; background: ${fillCSS(el.p.fill)}; -webkit-mask: ${mascaraConteudo(el)}; mask: ${mascaraConteudo(el)}`)}"></div>`;

/* Conteúdo interno do elemento */
function content(el){
  const p = el.p;
  if (fillCSS(p.fill) && pintaConteudo(el) && !isTextual(el)) return camadaPintada(el);
  switch (el.kind) {
    case 'input': return `<input placeholder="${esc(p.text)}"${p.password ? ' type="password"' : ''}>`;
    case 'image': return p.src
      ? `<img src="${esc(p.src)}" alt="${esc(el.name)}" style="width: 100%; height: 100%; object-fit: ${esc(p.fit)}; display: block">`
      : `<svg viewBox="0 0 24 24" width="40%" height="40%" fill="none" stroke="#9ca3af" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${ICONS.image}</svg>`;
    case 'icon': return `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="${p.filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="${esc(p.sw)}" stroke-linecap="round" stroke-linejoin="round">${ICONS[p.icon] || ''}</svg>`;
    case 'progress': return `<div style="${esc(`width: ${p.value}%; background: ${p.color}; border-radius: inherit`)}"></div>`;
    case 'text': return `<span class="t">${p.html ? limparRico(p.html) : esc(p.text)}</span>`;
    case 'svg': return p.svg || '';
    case 'merge': return conteudoMesclado(el);   // camadas mescladas (js/mesclar.js)
  }
  return '';
}
