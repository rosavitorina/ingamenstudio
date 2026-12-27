/* =====================================================================
   INTERAÇÕES NO CANVAS: selecionar, mover (com guias), redimensionar, área, pan
   ===================================================================== */
let drag = null, space = false;
function pt(e){ const r = stage.getBoundingClientRect(); return {x:(e.clientX - r.left) / zoom, y:(e.clientY - r.top) / zoom}; }
// imagem e texto comum crescem por inteiro ao puxar a seleção (botão e campo continuam mudando só a caixa)
const escalaJunto = el => (el.kind === 'image' && !!el.p.src) || textoSolto(el);
// Texto solto (sem fundo pintado, não é botão): cresce por inteiro pelos cantos e tem altura automática
const textoSolto = el => el.kind === 'text' && el.tag !== 'button' && !(el.p.fill.type !== 'none' && el.p.bgClip !== 'text');
// Altura da caixa segue o texto: no texto solto, cresce e diminui junto; nos outros (botão, badge…), só cresce se passar (`cresceOutros`).
function caberTexto(el, cresceOutros = false){
  const auto = textoSolto(el) && !el.p.clip; if (!auto && !cresceOutros) return;
  updateNode(el);
  const t = elsBox.querySelector(`[data-id="${el.id}"] .t`); if (!t) return;
  const precisa = Math.max(Math.ceil(el.p.size * el.p.lh), Math.ceil(t.offsetHeight + (el.p.padT || 0) + 2 * (el.p.borderW || 0)));
  if (precisa === el.h || (!auto && precisa < el.h)) return;
  if (el.p.rot) { const dy = (precisa - el.h) / 2, a = el.p.rot * Math.PI / 180; el.x -= Math.round(dy * Math.sin(a)); el.y += Math.round(dy * Math.cos(a) - dy); }   // girado: o topo fica parado
  el.h = precisa; updateNode(el);
}
function bbox(list){   // elementos com recorte contam só pela parte visível
  const rs = list.map(e => e.p ? visRect(e) : e);
  const x = Math.min(...rs.map(e => e.x)), y = Math.min(...rs.map(e => e.y));
  return {x, y, w: Math.max(...rs.map(e => e.x + e.w)) - x, h: Math.max(...rs.map(e => e.y + e.h)) - y};
}
// Elementos sob o ponteiro, do mais à frente para o mais atrás; buracos de recorte não contam
function elemsAt(e){
  const p = pt(e), lista = [];
  for (const n of document.elementsFromPoint(e.clientX, e.clientY)) {
    const nd = n.closest?.('#els .el'); if (!nd) continue;
    const el = byId(nd.dataset.id); if (!el || lista.includes(el)) continue;
    if (el.p.cuts?.items?.length) {   // ponto no espaço do elemento (desfaz a rotação) e checa a parte que sobrou
      const q = telaParaEl(el);
      if (!pontoVisivel(el, q[0] * p.x + q[2] * p.y + q[4], q[1] * p.x + q[3] * p.y + q[5])) continue;
    }
    lista.push(el);
  }
  return lista;
}
// Alt+clique: pega o elemento de baixo do que já está selecionado (útil em páginas importadas, cheias de camadas)
function elemAt(e){
  const lista = elemsAt(e);
  if (e.altKey && lista.length > 1) { const i = lista.findIndex(x => sel.includes(x.id)); if (i >= 0) return lista[(i + 1) % lista.length]; }
  return lista[0] || null;
}

// Toque (celular/tablet): um dedo move a vista, também em cima dos elementos (página importada é cheia deles);
// um toque seleciona e aí arrastar move o elemento; dois dedos dão zoom (pinça) e movem a vista; toque duplo no texto edita
const toques = new Map();
let ultimoToque = {id: null, t: 0};
function pinca(){ const [a, b] = [...toques.values()]; return {d: Math.hypot(a.x - b.x, a.y - b.y) || 1, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2}; }

vp.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') {
    toques.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (toques.size > 2) return;
    if (toques.size === 2) {   // segundo dedo: vira pinça; se o primeiro já tinha começado a mover algo, devolve ao lugar
      if (drag?.mode === 'move') drag.orig.forEach(o => { o.el.x = o.x; o.el.y = o.y; updateNode(o.el); });
      drag = {mode:'pinch', ...pinca()}; document.body.classList.remove('panning'); drawOverlay(); return;
    }
  }
  if (e.button !== 0 || e.target.isContentEditable) return;
  if (space) { drag = {mode:'pan', sx:e.clientX, sy:e.clientY, sl:vp.scrollLeft, st:vp.scrollTop}; document.body.classList.add('panning'); return; }
  document.activeElement?.blur?.();
  if (cutTool) { drag = {mode:'cut', start:pt(e), tool:cutTool}; e.preventDefault(); return; }   // área a apagar (js/recorte.js)
  const hd = e.target.closest('.hd');
  if (hd && hd.dataset.g) return iniciarTransformacao(e, hd);   // alças da seleção múltipla (js/transformar.js)
  if (hd && hd.dataset.dir === 'rot') {
    const el = selEls()[0], c = {x: el.x + el.w / 2, y: el.y + el.h / 2}, p0 = pt(e);
    drag = {mode:'rotate', el, c, start: p0, a0: Math.atan2(p0.y - c.y, p0.x - c.x), r0: el.p.rot || 0}; e.preventDefault(); return;
  }
  if (hd) { const el = selEls()[0]; drag = {mode:'resize', dir:hd.dataset.dir, start:pt(e), o:visRect(el), c0:centro(el), el, p0:{size: el.p.size, ls: el.p.ls, pad: el.p.pad, padT: el.p.padT}}; e.preventDefault(); return; }
  const rg = e.target.closest('.ruler'), gl = e.target.closest('.gline');
  if (rg || gl) {   // régua: cria guia; linha de guia: move (ou apaga ao devolver para a régua)
    const S = scr(), o = rg ? (rg.classList.contains('top') ? 'h' : 'v') : gl.dataset.o;
    const g = rg ? {o, pos: pt(e)[o === 'h' ? 'y' : 'x']} : guidesOf(S)[+gl.dataset.i];
    if (rg) guidesOf(S).push(g);
    drag = {mode:'guide', g, o}; e.preventDefault(); return;
  }
  const el = elemAt(e);
  if (e.pointerType === 'touch' && el && el.kind === 'text' && !el.locked) {   // toque duplo no mesmo texto: edita
    const agora = Date.now(), node = e.target.closest('#els .el');
    if (ultimoToque.id === el.id && agora - ultimoToque.t < 400 && node) { ultimoToque = {id: null, t: 0}; e.preventDefault(); return editarTexto(node, el); }
    ultimoToque = {id: el.id, t: agora};
  }
  if (e.pointerType === 'touch' && el && (el.locked || !sel.includes(el.id))) {
    drag = {mode:'pan', sx:e.clientX, sy:e.clientY, sl:vp.scrollLeft, st:vp.scrollTop, toque: el, moved: false};
    e.preventDefault(); return;
  }
  if (el && el.locked) {   // trancado: o clique seleciona, mas arrastar não move (vira seleção em área)
    drag = {mode:'marq', start:pt(e), base: e.shiftKey ? [...sel] : [], hit: el, shift: e.shiftKey, moved:false};
    if (!e.shiftKey) { sel = []; afterSel(); }
    return;
  }
  if (el && !el.locked) {
    const grupo = groupIds(el);
    // clicar (sem arrastar) num item de uma seleção maior deixa só ele selecionado, ao soltar
    const soEle = !e.shiftKey && sel.includes(el.id) && sel.some(i => !grupo.includes(i)) ? grupo : null;
    if (e.shiftKey) sel = sel.includes(el.id) ? sel.filter(i => !grupo.includes(i)) : [...new Set([...sel, ...grupo])];
    else if (!sel.includes(el.id)) sel = grupo;
    afterSel();
    if (sel.includes(el.id)) drag = {mode:'move', start:pt(e), orig:selEls().filter(x => !x.locked).map(x => ({el:x, x:x.x, y:x.y, r:visRect(x)})), moved:false, soEle};
    e.preventDefault(); return;
  }
  if (e.pointerType === 'touch') {   // no toque, arrastar o vazio move a vista (a seleção por área fica para o mouse)
    drag = {mode:'pan', sx:e.clientX, sy:e.clientY, sl:vp.scrollLeft, st:vp.scrollTop};
    if (sel.length) { sel = []; afterSel(); }
    return;
  }
  drag = {mode:'marq', start:pt(e), base: e.shiftKey ? [...sel] : []};
  if (!e.shiftKey) { sel = []; afterSel(); }
});

addEventListener('pointermove', e => {
  if (toques.has(e.pointerId)) toques.set(e.pointerId, {x: e.clientX, y: e.clientY});
  if (!drag) return;
  if (drag.mode === 'pinch') {   // o ponto da tela entre os dedos fica parado sob eles enquanto o zoom muda
    if (toques.size < 2) return;
    const q = pinca(), r = stage.getBoundingClientRect(), px = (drag.x - r.left) / zoom, py = (drag.y - r.top) / zoom;
    setZoom(zoom * q.d / drag.d);
    const r2 = stage.getBoundingClientRect();
    vp.scrollLeft += r2.left + px * zoom - q.x; vp.scrollTop += r2.top + py * zoom - q.y;
    Object.assign(drag, q); return;
  }
  if (drag.mode === 'pan') {
    if (drag.toque && !drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 8) return;   // o dedo treme: ainda é um toque
    drag.moved = true; ultimoToque = {id: null, t: 0};   // rolar ou mover não conta como o primeiro de um toque duplo
    vp.scrollLeft = drag.sl - (e.clientX - drag.sx); vp.scrollTop = drag.st - (e.clientY - drag.sy); return;
  }
  const p = pt(e), S = scr();
  if (drag.mode === 'guide') { drag.g.pos = Math.round(drag.o === 'h' ? p.y : p.x); drawOverlay(); return; }
  let dx = p.x - drag.start.x, dy = p.y - drag.start.y;
  if (drag.mode === 'move') {
    if (!drag.moved && Math.hypot(dx, dy) < 3 / zoom) return;
    drag.moved = true; ultimoToque = {id: null, t: 0};
    const b0 = bbox(drag.orig.map(o => o.r)), guides = [];
    // Guias inteligentes: bordas e centros da tela e dos outros elementos
    const others = S.els.filter(x => !x.hidden && !sel.includes(x.id));
    const vr = others.map(visRect);
    const tx = [0, S.w / 2, S.w, ...vr.flatMap(o => [o.x, o.x + o.w / 2, o.x + o.w]), ...guidesOf(S).filter(g => g.o === 'v').map(g => g.pos)];
    const ty = [0, S.h / 2, S.h, ...vr.flatMap(o => [o.y, o.y + o.h / 2, o.y + o.h]), ...guidesOf(S).filter(g => g.o === 'h').map(g => g.pos)];
    const th = 6 / zoom;
    const snap = (pos, size, targets) => { let best = null; for (const off of [0, size / 2, size]) for (const t of targets) { const d = t - (pos + off); if (Math.abs(d) < th && (!best || Math.abs(d) < Math.abs(best.d))) best = {d, t}; } return best; };
    const sx = snap(b0.x + dx, b0.w, tx), sy = snap(b0.y + dy, b0.h, ty);
    const g = $('#gridOn').checked ? (+$('#gridSize').value || 8) : 0;
    if (sx) { dx += sx.d; guides.push({v:sx.t, a:0, b:S.h}); } else if (g) dx = Math.round((b0.x + dx) / g) * g - b0.x;
    if (sy) { dy += sy.d; guides.push({h:sy.t, a:0, b:S.w}); } else if (g) dy = Math.round((b0.y + dy) / g) * g - b0.y;
    drag.orig.forEach(o => { o.el.x = Math.round(o.x + dx); o.el.y = Math.round(o.y + dy); updateNode(o.el); });
    drawOverlay(guides);
  } else if (drag.mode === 'rotate') {
    const a = Math.atan2(p.y - drag.c.y, p.x - drag.c.x);
    let deg = drag.r0 + (a - drag.a0) * 180 / Math.PI;
    if (e.shiftKey) deg = Math.round(deg / 15) * 15;
    else { const near = Math.round(deg / 45) * 45; if (Math.abs(deg - near) < 4) deg = near; }  // ímã em 0°, 45°, 90°...
    drag.el.p.rot = Math.round(((deg + 180) % 360 + 360) % 360 - 180);
    updateNode(drag.el); drawOverlay();
  } else if (drag.mode === 'resize') {
    // elemento girado: o arrasto é medido nos eixos do próprio elemento (antes a alça andava torta)
    const rad = (drag.el.p.rot || 0) * Math.PI / 180, co = Math.cos(rad), si = Math.sin(rad);
    if (rad) [dx, dy] = [dx * co + dy * si, -dx * si + dy * co];
    const o = drag.o, d = drag.dir; let {x, y, w, h} = o;
    if (d.includes('e')) w = o.w + dx;
    if (d.includes('w')) { w = o.w - dx; x = o.x + dx; }
    if (d.includes('s')) h = o.h + dy;
    if (d.includes('n')) { h = o.h - dy; y = o.y + dy; }
    // imagem e texto: os cantos aumentam por inteiro (proporção travada, a letra acompanha); Shift faz o contrário.
    // As laterais mudam só a largura ou só a altura: a imagem estica junto e o texto se reorganiza.
    const junto = escalaJunto(drag.el) && d.length === 2;
    if (d.length === 1 && !e.shiftKey && drag.el.kind === 'image' && drag.el.p.fit === 'contain') drag.el.p.fit = 'fill';
    if (junto !== e.shiftKey) { // mantém proporção
      const r = o.w / o.h;
      if (d === 'n' || d === 's') w = h * r; else h = w / r;
      if (d.includes('n')) y = o.y + o.h - h;
      if (d.includes('w')) x = o.x + o.w - w;
      if (d === 'n' || d === 's') x = o.x + (o.w - w) / 2;   // alça do meio: cresce para os dois lados
      if (d === 'e' || d === 'w') y = o.y + (o.h - h) / 2;
    }
    if (w < 2) { if (d.includes('w')) x = o.x + o.w - 2; w = 2; }
    if (h < 1) { if (d.includes('n')) y = o.y + o.h - 1; h = 1; }
    setVisRect(drag.el, {x:Math.round(x), y:Math.round(y), w:Math.round(w), h:Math.round(h)});
    if (junto && !e.shiftKey && isTextual(drag.el)) {   // o tamanho da letra (e recuos) segue a caixa
      const k = drag.el.h / o.h, p0 = drag.p0, q = v => Math.round(v * k * 10) / 10;
      drag.el.p.size = Math.max(1, q(p0.size));
      for (const c of ['ls', 'pad', 'padT', 'strokeW']) if (p0[c]) drag.el.p[c] = q(p0[c]);
    }
    if (isTextual(drag.el) && (d === 'e' || d === 'w')) caberTexto(drag.el, true);   // largura nova: a altura segue o texto
    if (rad) {   // o lado oposto à alça fica parado na tela (a rotação é em volta do centro, que mudou)
      const anc = r => ({x: d.includes('w') ? r.x + r.w : d.includes('e') ? r.x : r.x + r.w / 2, y: d.includes('n') ? r.y + r.h : d.includes('s') ? r.y : r.y + r.h / 2});
      const naTela = (q, c) => ({x: c.x + (q.x - c.x) * co - (q.y - c.y) * si, y: c.y + (q.x - c.x) * si + (q.y - c.y) * co});
      const a0 = naTela(anc(o), drag.c0), a1 = naTela(anc(visRect(drag.el)), centro(drag.el));
      drag.el.x = Math.round(drag.el.x + a0.x - a1.x); drag.el.y = Math.round(drag.el.y + a0.y - a1.y);
    }
    updateNode(drag.el); drawOverlay();
  } else if (drag.mode === 'gscale' || drag.mode === 'grot') {
    arrastarTransformacao(e, p);
  } else if (drag.mode === 'cut') {
    let w = Math.abs(dx), h = Math.abs(dy); if (e.shiftKey) w = h = Math.max(w, h);
    drag.m = {x: dx < 0 ? drag.start.x - w : drag.start.x, y: dy < 0 ? drag.start.y - h : drag.start.y, w, h};
    drawOverlay([], drag.m, drag.tool);
  } else if (drag.mode === 'marq') {
    if (Math.hypot(dx, dy) > 3 / zoom) drag.moved = true;
    const m = {x:Math.min(p.x, drag.start.x), y:Math.min(p.y, drag.start.y), w:Math.abs(dx), h:Math.abs(dy)};
    const hit = S.els.filter(o => !o.hidden && !o.locked && sobrepoe(caixaVisivel(o), m)).map(o => o.id);   // considera a rotação
    sel = expandGroups([...new Set([...drag.base, ...hit])]);
    drawOverlay([], m);
  }
});
function soltarPonteiro(e){
  toques.delete(e.pointerId);
  if (!drag) return;
  const d = drag; drag = null; document.body.classList.remove('panning');
  if (d.mode === 'pan' && d.toque && !d.moved && e.type === 'pointerup') { sel = groupIds(d.toque); afterSel(); }
  if (d.mode === 'guide') {   // soltar fora da tela (na régua) apaga a guia
    const S = scr(), lim = d.o === 'h' ? S.h : S.w;
    if (d.g.pos < 0 || d.g.pos > lim) S.guides = guidesOf(S).filter(g => g !== d.g);
    commit(); renderStage(); return;
  }
  if (d.mode === 'move' && d.moved || ['resize', 'rotate', 'gscale', 'grot'].includes(d.mode)) { commit(); renderLayers(); renderInspector(); renderStage(); }
  if (d.mode === 'move' && !d.moved && d.soEle) { sel = d.soEle; afterSel(); }
  if (d.mode === 'cut') {
    const t = d.tool; setCutTool(null);
    if (d.m && d.m.w >= 3 && d.m.h >= 3) applyRegion(d.m, t); else drawOverlay();
    return;
  }
  if (d.mode === 'marq') {
    if (d.hit && !d.moved) { const g = groupIds(d.hit); sel = d.shift ? [...new Set([...sel, ...g])] : g; }   // clique num trancado
    afterSel();
  }
}
addEventListener('pointerup', soltarPonteiro);
addEventListener('pointercancel', soltarPonteiro);

// Duplo clique: editar texto direto no canvas
vp.addEventListener('dblclick', e => {
  const node = e.target.closest('#els .el'), el = node && byId(node.dataset.id);
  if (!el || el.kind !== 'text' || el.locked || rtEd?.el === el) return;   // já em edição (o toque duplo chega antes)
  editarTexto(node, el);   // texto-rico.js: barrinha de negrito, itálico etc. no trecho selecionado
});

// Zoom: Ctrl+roda do mouse
vp.addEventListener('wheel', e => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, {passive:false});
function setZoom(z){ zoom = Math.min(4, Math.max(.1, z)); renderStage(); syncTop(); }
function fitZoom(){   // desconta a margem em volta da tela (menor no celular, ver estilo.css)
  const S = scr(), m = 2 * (parseFloat(getComputedStyle($('#vpIn')).paddingLeft) || 70);
  setZoom(Math.min(1, (vp.clientWidth - m) / S.w, (vp.clientHeight - m) / S.h));
}
