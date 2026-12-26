/* =====================================================================
   RECORTE: subtrair uma forma de outra e apagar uma área, como no Photoshop.
   Não destrói nada: o elemento guarda `p.cuts` (buracos em coordenadas dele) e o
   visual vira uma máscara CSS (mesma função no editor e no HTML exportado).
   ===================================================================== */
// Matrizes SVG [a b c d e f]: mMul(A, B) aplica B primeiro e depois A
const mMul = (A, B) => [A[0]*B[0] + A[2]*B[1], A[1]*B[0] + A[3]*B[1], A[0]*B[2] + A[2]*B[3], A[1]*B[2] + A[3]*B[3], A[0]*B[4] + A[2]*B[5] + A[4], A[1]*B[4] + A[3]*B[5] + A[5]];
const mTr = (x, y) => [1, 0, 0, 1, x, y];
const mRot = deg => { const a = deg * Math.PI / 180; return [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]; };
const centro = el => ({x: el.x + el.w / 2, y: el.y + el.h / 2});
// espaço do elemento (0..w, 0..h) -> espaço da tela, e o caminho de volta
// (o espelho, p.flipX/flipY, vem antes da rotação, como no CSS "rotate() scale()")
const mEsp = el => [el.p.flipX ? -1 : 1, 0, 0, el.p.flipY ? -1 : 1, 0, 0];
const elParaTela = el => { const c = centro(el); return mMul(mTr(c.x, c.y), mMul(mRot(el.p.rot || 0), mMul(mEsp(el), mTr(-el.w / 2, -el.h / 2)))); };
const telaParaEl = el => { const c = centro(el); return mMul(mTr(el.w / 2, el.h / 2), mMul(mEsp(el), mMul(mRot(-(el.p.rot || 0)), mTr(-c.x, -c.y)))); };
const arred4 = v => Math.round(v * 1e4) / 1e4;

// Caixa (alinhada aos eixos) que envolve o elemento já girado
function caixaGirada(el){
  const m = elParaTela(el), pts = [[0, 0], [el.w, 0], [el.w, el.h], [0, el.h]].map(([x, y]) => [m[0]*x + m[2]*y + m[4], m[1]*x + m[3]*y + m[5]]);
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
  return {x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys)};
}
const sobrepoe = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

// Contorno de um elemento no próprio espaço: retângulo (com cantos), elipse ou polígono
function contornoDe(el){
  const p = el.p, base = {w: el.w, h: el.h}, pc = (v, n) => String(v).endsWith('%') ? parseFloat(v) * n / 100 : parseFloat(v) || 0;
  if (el.kind === 'shape') {
    if (p.shape === 'ellipse' || p.shape === 'blob') return {...base, t: 'e'};
    const m = clipFor(p).match(/^polygon\((.*)\)$/);
    if (m) return {...base, t: 'p', pts: m[1].split(',').map(s => { const [x, y] = s.trim().split(/\s+/); return [pc(x, el.w), pc(y, el.h)]; })};
  }
  return {...base, t: 'r', rx: Math.min(p.radius || 0, el.w / 2, el.h / 2)};
}

/* Parte visível: depois de recortar, a caixa de seleção segue o que sobrou (frações da caixa em p.vis).
   O elemento continua sendo desenhado inteiro (visual idêntico); só alças, alinhar, encaixe e os campos X/Y/L/A usam a parte visível. */
const visOf = el => el.p?.vis || {l: 0, t: 0, r: 1, b: 1};
// parte visível como aparece (elemento espelhado: as frações trocam de lado)
const visVista = el => { const v = visOf(el), x = el.p?.flipX, y = el.p?.flipY; return {l: x ? 1 - v.r : v.l, r: x ? 1 - v.l : v.r, t: y ? 1 - v.b : v.t, b: y ? 1 - v.t : v.b}; };
function visRect(el){ const v = visVista(el); return {x: el.x + v.l * el.w, y: el.y + v.t * el.h, w: (v.r - v.l) * el.w, h: (v.b - v.t) * el.h}; }
// Põe a parte visível no retângulo nb (a caixa inteira se ajusta em volta)
function setVisRect(el, nb){
  const v = visVista(el), fw = v.r - v.l || 1, fh = v.b - v.t || 1;
  el.w = Math.max(1, Math.round(nb.w / fw)); el.h = Math.max(1, Math.round(nb.h / fh));
  el.x = Math.round(nb.x - v.l * el.w); el.y = Math.round(nb.y - v.t * el.h);
}
function tracar(g, it, m){
  g.save(); g.transform(...m); g.beginPath();
  if (it.t === 'e') g.ellipse(it.w / 2, it.h / 2, it.w / 2, it.h / 2, 0, 0, Math.PI * 2);
  else if (it.t === 'p') (it.pts || []).forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]));
  else g.roundRect(0, 0, it.w, it.h, it.rx || 0);
  g.closePath(); g.fill(); g.restore();
}
// Desenha o contorno e apaga os buracos para achar o que sobrou (precisão ~1px)
function calcVis(el){
  const c = el.p.cuts; if (!c?.items?.length) return null;
  const k = Math.min(1, 1200 / Math.max(el.w, el.h)), cw = Math.max(1, Math.ceil(el.w * k)), ch = Math.max(1, Math.ceil(el.h * k));
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d', {willReadFrequently: true}); g.scale(k, k); g.fillStyle = '#000';
  tracar(g, contornoDe(el), [1, 0, 0, 1, 0, 0]);
  g.globalCompositeOperation = 'destination-out';
  const esc = [el.w / c.w, 0, 0, el.h / c.h, 0, 0];
  c.items.forEach(it => tracar(g, it, mMul(esc, it.m)));
  const d = g.getImageData(0, 0, cw, ch).data; let x0 = cw, y0 = ch, x1 = -1, y1 = -1;
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) if (d[(y * cw + x) * 4 + 3] > 16) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return null;   // tudo apagado: mantém a caixa
  const f = (v, n) => { const r = Math.round(v * 1e4) / 1e4; return r * n < 0.75 ? 0 : (1 - r) * n < 0.75 ? 1 : r; };
  const v = {l: f(x0 / cw, el.w), t: f(y0 / ch, el.h), r: 1 - f(1 - (x1 + 1) / cw, el.w), b: 1 - f(1 - (y1 + 1) / ch, el.h)};
  return v.l === 0 && v.t === 0 && v.r === 1 && v.b === 1 ? null : v;
}
function ajustarVis(el){ const v = calcVis(el); if (v) el.p.vis = v; else delete el.p.vis; }

// Caixa (alinhada aos eixos, na tela) da parte visível, já com a rotação: usada na seleção por área e no "Apagar área"
function caixaVisivel(el){
  const v = visOf(el), m = elParaTela(el), w = el.w, h = el.h;
  const pts = [[v.l * w, v.t * h], [v.r * w, v.t * h], [v.r * w, v.b * h], [v.l * w, v.b * h]].map(([x, y]) => [m[0]*x + m[2]*y + m[4], m[1]*x + m[3]*y + m[5]]);
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), x = Math.min(...xs), y = Math.min(...ys);
  return {x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y};
}
// O ponto (no espaço do elemento) cai num buraco do recorte? O navegador não leva a máscara em conta ao clicar,
// então sem isso um clique na área apagada selecionava o elemento recortado em vez do que aparece por baixo.
const ctxToque = document.createElement('canvas').getContext('2d');
function caminhoDe(it){
  const p = new Path2D();
  if (it.t === 'e') p.ellipse(it.w / 2, it.h / 2, Math.max(0, it.w / 2), Math.max(0, it.h / 2), 0, 0, Math.PI * 2);
  else if (it.t === 'p') (it.pts || []).forEach((q, i) => i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]));
  else p.roundRect(0, 0, it.w, it.h, Math.max(0, it.rx || 0));
  p.closePath(); return p;
}
function pontoVisivel(el, x, y){
  const c = el.p.cuts; if (!c?.items?.length) return true;
  const v = visOf(el); if (x < v.l * el.w || x > v.r * el.w || y < v.t * el.h || y > v.b * el.h) return false;
  const escala = [el.w / c.w, 0, 0, el.h / c.h, 0, 0];
  try {
    for (const it of c.items) { ctxToque.setTransform(...mMul(escala, it.m)); if (ctxToque.isPointInPath(caminhoDe(it), x, y)) return false; }
  } finally { ctxToque.setTransform(1, 0, 0, 1, 0, 0); }
  return true;
}

// Soma buracos a um elemento. Cada item vem com `m`: do espaço do item para a tela.
function addCuts(el, itens){
  const c = el.p.cuts ||= {w: el.w, h: el.h, items: []};
  const volta = telaParaEl(el), esc = [c.w / el.w, 0, 0, c.h / el.h, 0, 0];   // cortes antigos continuam proporcionais se o elemento foi redimensionado
  itens.forEach(({m, ...resto}) => c.items.push({...resto, m: mMul(esc, mMul(volta, m)).map(arred4)}));
  ajustarVis(el);
}

// Máscara CSS (alpha) a partir dos buracos. Só números entram no SVG, nunca texto livre.
function cutDecl(p){
  const c = p.cuts; if (!c || !Array.isArray(c.items) || !c.items.length || p.mask) return [];
  const n = v => Number.isFinite(+v) ? +v : 0, W = n(c.w) || 1, H = n(c.h) || 1;
  const tf = m => `transform="matrix(${(Array.isArray(m) ? m : [1, 0, 0, 1, 0, 0]).slice(0, 6).map(v => arred4(n(v))).join(' ')})"`;
  const itens = c.items.map(it => {
    const w = n(it.w), h = n(it.h);
    if (it.t === 'e') return `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2}" ry="${h / 2}" ${tf(it.m)}/>`;
    if (it.t === 'p') return `<polygon points="${(it.pts || []).map(q => `${n(q[0])},${n(q[1])}`).join(' ')}" ${tf(it.m)}/>`;
    return `<rect width="${w}" height="${h}" rx="${n(it.rx)}" ${tf(it.m)}/>`;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><defs><mask id="m" maskUnits="userSpaceOnUse" x="0" y="0" width="${W}" height="${H}">` +
    `<rect width="${W}" height="${H}" fill="#fff"/><g fill="#000">${itens}</g></mask></defs><rect width="${W}" height="${H}" mask="url(#m)"/></svg>`;
  const css = `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0 / 100% 100% no-repeat`;
  return [`-webkit-mask: ${css}`, `mask: ${css}`];
}

/* ---------- Ações ---------- */
let cutTool = null;   // 'r' | 'e': esperando o usuário arrastar a área a apagar
function setCutTool(t){
  cutTool = t; document.body.classList.toggle('cutting', !!t);
  if (t) { sel = sel.filter(id => !byId(id)?.locked); toast('Arraste sobre a tela para marcar a área a apagar (Shift: quadrado/círculo). Esc cancela.'); }
  renderInspector();
}
function startCutTool(t){
  if (!selEls().some(e => !e.locked)) return toast('Selecione primeiro o que quer recortar (elementos trancados não são recortados).');
  setCutTool(cutTool === t ? null : t);
}
function applyRegion(m, t){
  const alvos = selEls().filter(e => !e.locked && !e.hidden && sobrepoe(caixaVisivel(e), m));
  if (!alvos.length) return toast('A área não toca em nenhum elemento selecionado.');
  alvos.forEach(e => addCuts(e, [{t, w: m.w, h: m.h, m: mTr(m.x, m.y)}]));
  commit(); render(); toast(`Área apagada em ${alvos.length} elemento(s)`);
}
// A forma mais à frente da seleção "morde" as de baixo
function subtractTop(manter){
  const list = selEls(), S = scr();
  if (list.length < 2) return toast('Selecione 2 ou mais formas que se sobrepõem.');
  const topo = list.reduce((a, b) => S.els.indexOf(b) > S.els.indexOf(a) ? b : a), cx = caixaGirada(topo);
  const alvos = list.filter(e => e !== topo && !e.locked && sobrepoe(caixaGirada(e), cx));
  if (!alvos.length) return toast('A forma de cima não encosta nas outras selecionadas.');
  const o = contornoDe(topo), m = elParaTela(topo);
  alvos.forEach(e => addCuts(e, [{...o, m}]));
  if (!manter) { S.els = S.els.filter(e => e !== topo); sel = sel.filter(i => i !== topo.id); }
  commit(); render(); toast(`${alvos.length} elemento(s) recortado(s)`);
}
function clearCuts(){ const l = selEls().filter(e => e.p.cuts); if (!l.length) return; l.forEach(e => { delete e.p.cuts; delete e.p.vis; }); commit(); render(); }

function cutSection(els){
  const comCortes = els.some(e => e.p.cuts?.items?.length), btn = (a, t, on) => `<button data-act="${a}"${on ? ' class="pri"' : ''}>${t}</button>`;
  let b = `<div class="row full">${btn('cutr', 'Apagar área (retângulo)', cutTool === 'r')}${btn('cute', 'Apagar área (elipse)', cutTool === 'e')}</div>`;
  if (els.length > 1) b += `<div class="row full">${btn('subtract', 'Subtrair a de cima')}${btn('subtractkeep', 'Subtrair (manter a de cima)')}</div>`;
  if (comCortes) b += `<div class="row full"><button data-act="uncut">Remover recortes</button></div>`;
  b += `<p class="hint">${els.length > 1 ? 'A forma que está mais à frente da seleção recorta as de baixo. ' : ''}O recorte não é destrutivo: “Remover recortes” devolve a forma inteira. Sombras externas também são cortadas; ao recortar com um blob, o buraco sai como elipse.</p>`;
  return F.sec('Recortar' + (comCortes ? ' ✂' : ''), b, !!cutTool || comCortes || els.length > 1);
}
