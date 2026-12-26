/* =====================================================================
   GRADIENTES E PREENCHIMENTOS: converte o objeto "fill" do JSON em CSS
   ===================================================================== */
// Várias paradas: f.stops = [{c, pos}] (0–100). Sem stops, vale c1 -> c2.
const stopsCSS = f => f.stops && f.stops.length >= 2 ? f.stops.map(s => `${s.c} ${s.pos}%`).join(', ') : null;
function fillCSS(f){
  if (!f || f.type === 'none') return '';
  switch (f.type) {
    case 'solid': return f.c1;
    case 'linear': return `linear-gradient(${f.angle}deg, ${stopsCSS(f) || f.c1 + ', ' + f.c2})`;
    case 'mirror': return `linear-gradient(${f.angle}deg, ${f.c1}, ${f.c2} 50%, ${f.c1})`;  // reflexo: paradas espelhadas
    case 'radial': return `radial-gradient(circle at ${f.cx ?? 50}% ${f.cy ?? 50}%, ${stopsCSS(f) || f.c1 + ', ' + f.c2})`;
    case 'conic': return `conic-gradient(from ${f.angle}deg at ${f.cx ?? 50}% ${f.cy ?? 50}%, ${stopsCSS(f) || f.c1 + ', ' + f.c2 + ', ' + f.c1})`;
    case 'mesh': return [[0, 0, f.c1], [100, 0, f.c2], [0, 100, f.c3 || '#0e0b0c'], [100, 100, f.c4 || '#ffe3ef']]
      .map(([x, y, c]) => `radial-gradient(at ${x}% ${y}%, ${c}, transparent 65%)`).join(', ') + ', ' + f.c1;   // malha: uma cor em cada canto
    case 'image': return f.src ? `url("${f.src}") center/cover no-repeat` : '';
    case 'raw': return f.css || '';   // CSS livre (usado pelas páginas capturadas)
    case 'pattern': return texturaCSS(f);
  }
  return '';
}

/* Texturas: desenho repetido feito só com gradientes (sem imagem), igual no canvas e no HTML exportado.
   c1 = cor do fundo, c2 = cor do desenho, size = tamanho do módulo (px), thick = espessura (%), angle = inclinação. */
const TEXTURAS = {dots: 'Poá', dots2: 'Poá alternado', stripes: 'Listras', grid: 'Grade', check: 'Xadrez', zigzag: 'Zigue-zague'};
const TEX_ESPESSURA = {dots: 50, dots2: 40, stripes: 50, grid: 8};   // padrão de cada uma; xadrez e zigue-zague não usam
function texturaCSS(f){
  const a = f.c1 || '#ffffff', b = f.c2 || '#741b2f', s = Math.max(2, +f.size || 20), h = s / 2;
  const pat = TEXTURAS[f.pat] ? f.pat : 'dots', t = Math.min(100, Math.max(1, +(f.thick ?? TEX_ESPESSURA[pat]) || 1));
  const bola = `radial-gradient(circle closest-side, ${b} ${t}%, transparent ${Math.min(100, t + 3)}%)`;
  switch (pat) {
    case 'dots': return `${bola} 0 0/${s}px ${s}px, ${a}`;
    case 'dots2': return `${bola} 0 0/${s}px ${s}px, ${bola} ${h}px ${h}px/${s}px ${s}px, ${a}`;
    case 'stripes': { const k = R(s * t / 100); return `repeating-linear-gradient(${f.angle ?? 45}deg, ${b} 0 ${k}px, ${a} ${k}px ${s}px)`; }
    case 'grid': { const k = Math.max(1, R(s * t / 100)); return `linear-gradient(${b} ${k}px, transparent ${k}px) 0 0/${s}px ${s}px, linear-gradient(90deg, ${b} ${k}px, transparent ${k}px) 0 0/${s}px ${s}px, ${a}`; }
    case 'check': return `conic-gradient(${b} 25%, ${a} 0 50%, ${b} 0 75%, ${a} 0) 0 0/${s}px ${s}px`;
    case 'zigzag': return [[135, -h, 0], [225, -h, 0], [315, 0, 0]].map(([g, x, y]) => `linear-gradient(${g}deg, ${b} 25%, transparent 25%) ${x}px ${y}px/${s}px ${s}px`).join(', ') +
      `, linear-gradient(45deg, ${b} 25%, ${a} 25%) 0 0/${s}px ${s}px`;
  }
}
