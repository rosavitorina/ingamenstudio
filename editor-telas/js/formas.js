/* =====================================================================
   FORMAS: polígonos, estrelas, blobs e o clip-path de cada forma
   ===================================================================== */
function starPoly(n, inner){
  const pts = [];
  for (let i = 0; i < n * 2; i++) { const a = (-90 + i * 180 / n) * Math.PI / 180, r = i % 2 ? inner * 50 : 50; pts.push(`${R(50 + r * Math.cos(a))}% ${R(50 + r * Math.sin(a))}%`); }
  return `polygon(${pts.join(', ')})`;
}
function regPoly(n){
  const pts = [];
  for (let i = 0; i < n; i++) { const a = (-90 + i * 360 / n) * Math.PI / 180; pts.push(`${R(50 + 50 * Math.cos(a))}% ${R(50 + 50 * Math.sin(a))}%`); }
  return `polygon(${pts.join(', ')})`;
}
function randBlob(){ const r = () => 30 + Math.round(Math.random() * 40); const a = r(), b = r(), c = r(), d = r(); return `${a}% ${100-a}% ${b}% ${100-b}% / ${c}% ${d}% ${100-d}% ${100-c}%`; }
function clipFor(p){
  switch (p.shape) {
    case 'triangle': return 'polygon(50% 0, 100% 100%, 0 100%)';
    case 'diamond': return 'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)';
    case 'hexagon': return 'polygon(25% 0, 75% 0, 100% 50%, 75% 100%, 25% 100%, 0 50%)';
    case 'arrow': return 'polygon(0 30%, 60% 30%, 60% 0, 100% 50%, 60% 100%, 60% 70%, 0 70%)';
    case 'chevron': return 'polygon(0 0, 70% 0, 100% 50%, 70% 100%, 0 100%, 30% 50%)';
    case 'star': return starPoly(Math.min(200, p.points || 5), p.inner ?? .45);
    case 'polygon': return regPoly(Math.min(200, p.points || 6));   // teto: um arquivo de fora com um milhão de pontas travaria o Studio
  }
  return '';
}
