/* =====================================================================
   TRANSFORMAR A SELEÇÃO INTEIRA: escalar e girar vários elementos juntos
   (alças na caixa da seleção ou números no Inspetor). Elementos trancados ficam parados.
   ===================================================================== */
const movel = () => selEls().filter(e => !e.locked && !e.hidden);
const norm180 = d => Math.round(((d + 180) % 360 + 360) % 360 - 180);

// Foto dos valores de cada elemento no começo da transformação (tudo é recalculado a partir dela)
function fotoDe(list){
  return list.map(el => { const p = el.p, sh = p.shadow;
    return {el, x: el.x, y: el.y, w: el.w, h: el.h, rot: p.rot || 0,
      p: {size: p.size, radius: p.radius, borderW: p.borderW, pad: p.pad, ls: p.ls, glass: p.glass, blur: p.blur, sw: p.sw, sh: sh && {x: sh.x, y: sh.y, blur: sh.blur, spread: sh.spread}}}; });
}
const um = v => Math.round(v * 10) / 10;

// nb: nova caixa da seleção; b: caixa original
function aplicarEscala(foto, b, nb){
  const sx = nb.w / b.w, sy = nb.h / b.h, k = Math.sqrt(sx * sy);
  foto.forEach(o => {
    const el = o.el, p = el.p;
    el.x = Math.round(nb.x + (o.x - b.x) * sx); el.y = Math.round(nb.y + (o.y - b.y) * sy);
    el.w = Math.max(1, Math.round(o.w * sx)); el.h = Math.max(1, Math.round(o.h * sy));
    const livre = n => !propTrancada(el, n);   // seções trancadas não mudam de valor
    if (o.p.size && livre('size')) p.size = um(o.p.size * k);
    if (o.p.radius && o.p.radius < 900 && livre('radius')) p.radius = um(o.p.radius * k);
    ['borderW', 'pad', 'ls', 'glass', 'blur', 'sw', 'strokeW'].forEach(n => { if (o.p[n] && livre(n)) p[n] = um(o.p[n] * k); });
    if (o.p.sh && livre('shadow')) ['x', 'y', 'blur', 'spread'].forEach(n => p.shadow[n] = um(o.p.sh[n] * k));
  });
}
function aplicarGiro(foto, c, deg){
  const m = mRot(deg);
  foto.forEach(o => {
    const cx = o.x + o.w / 2 - c.x, cy = o.y + o.h / 2 - c.y;
    o.el.x = um(c.x + m[0] * cx + m[2] * cy - o.w / 2); o.el.y = um(c.y + m[1] * cx + m[3] * cy - o.h / 2);
    o.el.p.rot = norm180(o.rot + deg);
  });
}
function iniciarTransformacao(e, hd){
  const list = movel(); if (!list.length) return;
  const b = bbox(list), p0 = pt(e), foto = fotoDe(list), c = {x: b.x + b.w / 2, y: b.y + b.h / 2};
  drag = hd.dataset.dir === 'rot'
    ? {mode: 'grot', foto, c, a0: Math.atan2(p0.y - c.y, p0.x - c.x)}
    : {mode: 'gscale', dir: hd.dataset.dir, foto, b, start: p0};
  e.preventDefault();
}
function arrastarTransformacao(e, p){
  if (drag.mode === 'grot') {
    let deg = (Math.atan2(p.y - drag.c.y, p.x - drag.c.x) - drag.a0) * 180 / Math.PI;
    if (e.shiftKey) deg = Math.round(deg / 15) * 15;
    aplicarGiro(drag.foto, drag.c, deg);
  } else {
    const b = drag.b, d = drag.dir, dx = p.x - drag.start.x, dy = p.y - drag.start.y; let {x, y, w, h} = b;
    if (d.includes('e')) w = b.w + dx;
    if (d.includes('w')) { w = b.w - dx; x = b.x + dx; }
    if (d.includes('s')) h = b.h + dy;
    if (d.includes('n')) { h = b.h - dy; y = b.y + dy; }
    if (e.shiftKey) {   // mantém a proporção
      const r = b.w / b.h;
      if (d === 'n' || d === 's') w = h * r; else h = w / r;
      if (d.includes('n')) y = b.y + b.h - h;
      if (d.includes('w')) x = b.x + b.w - w;
    }
    if (w < 8) { if (d.includes('w')) x = b.x + b.w - 8; w = 8; }
    if (h < 8) { if (d.includes('n')) y = b.y + b.h - 8; h = 8; }
    aplicarEscala(drag.foto, b, {x, y, w, h});
  }
  drag.foto.forEach(o => updateNode(o.el)); drawOverlay();
}
// Pelo Inspetor: valores exatos
function girarSelecao(deg){
  const list = movel(); if (!list.length || !deg) return;
  const b = bbox(list); aplicarGiro(fotoDe(list), {x: b.x + b.w / 2, y: b.y + b.h / 2}, deg); commit(); render();
}
function escalarSelecao(pct){
  const list = movel(); if (!list.length || !(pct > 0) || pct === 100) return;
  const b = bbox(list), k = pct / 100, w = b.w * k, h = b.h * k;
  aplicarEscala(fotoDe(list), b, {x: b.x + (b.w - w) / 2, y: b.y + (b.h - h) / 2, w, h}); commit(); render();
}
function transformSection(){
  return F.sec('Transformar seleção',
    `<label class="f"><span>Girar (°)</span><input type="number" id="gRot" value="15" step="5"></label><div class="row"><button data-act="grot">Girar</button></div>` +
    `<label class="f"><span>Escala (%)</span><input type="number" id="gScale" value="110" step="5" min="1"></label><div class="row"><button data-act="gscale">Escalar</button></div>` +
    '<p class="hint">Gira ou escala todos juntos a partir do centro da seleção. Também dá para arrastar as alças e o círculo de rotação em volta da seleção (Shift: proporção / passos de 15°). Texto, cantos, bordas e sombras acompanham a escala.</p>');
}
