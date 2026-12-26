/* =====================================================================
   ESTADO: o projeto é só um objeto JSON (telas -> elementos -> propriedades)
   ===================================================================== */
let project, cur, sel = [], zoom = 1, clip = null;
const scr = () => project.screens.find(s => s.id === cur) || project.screens[0];
const byId = id => scr().els.find(e => e.id === id);
const selEls = () => sel.map(byId).filter(Boolean);
const newScreen = (name, w, h) => ({id: uid(), name, w, h, fill: solid('#ffffff'), els: [], guides: []});
const guidesOf = S => S.guides ||= [];

/* Grupos: elementos com o mesmo `group` se selecionam e se movem juntos (o JSON continua plano). */
const groupIds = el => el.group ? scr().els.filter(x => x.group === el.group).map(x => x.id) : [el.id];
const expandGroups = ids => [...new Set(ids.flatMap(id => { const el = byId(id); return el ? groupIds(el) : []; }))];
function groupSel(){ if (sel.length < 2) return toast('Selecione 2 ou mais elementos para agrupar.'); const g = uid(); selEls().forEach(e => e.group = g); commit(); render(); }
function ungroupSel(){ const gs = new Set(selEls().map(e => e.group).filter(Boolean)); if (!gs.size) return; scr().els.forEach(e => { if (gs.has(e.group)) delete e.group; }); commit(); render(); }
function regroup(copies){ const map = {}; copies.forEach(c => { if (c.group) c.group = map[c.group] ||= uid(); }); }

function mergeP(p = {}, textual){
  const out = Object.assign(clone(BASE), textual ? clone(TEXT) : {}, clone(p));
  out.fill = Object.assign(clone(BASE.fill), p.fill || {});
  out.shadow = Object.assign(clone(BASE.shadow), p.shadow || {});
  out.anim = Object.assign(clone(BASE.anim), p.anim || {});
  return out;
}
const isTextual = el => el.kind === 'text' || el.kind === 'input';

/* Cria um elemento a partir de uma chave da paleta: "c:btn", "shape:star", "icon:home" */
function createEl(key){
  const [t, n] = key.split(':'); let def;
  if (t === 'c') def = COMP_INDEX[n];
  else if (t === 'shape') {
    const p = {shape:n, fill:grad('#741b2f','#e8799a'), points: n === 'star' ? 5 : 6, inner:.45};
    if (n === 'rounded') p.radius = 28;
    if (n === 'blob') p.blob = randBlob();
    def = {label:SHAPES[n], kind:'shape', w: n === 'line' ? 200 : 120, h: n === 'line' ? 4 : 120, p};
    if (n === 'line') { p.fill = solid('#111827'); p.radius = 999; }
  } else if (t === 'emoji') def = {label:'Emoji ' + n, kind:'text', tag:'span', w:64, h:64, p:{text:n, size:48, align:'center', valign:'center', lh:1, nowrap:true}};
  else def = {label:'Ícone ' + n, kind:'icon', w:32, h:32, p:{icon:n, sw:2, filled:false, color:'#111827'}};
  const el = {id:uid(), name:def.label, kind:def.kind, tag:def.tag || 'div', x:0, y:0, w:def.w, h:def.h,
    hidden:false, locked:false, p:mergeP(def.p, isTextual({kind:def.kind}))};
  if (['text', 'icon', 'svg'].includes(el.kind) && el.tag !== 'button' && el.p.fill.type === 'none') el.p.bgClip = 'text';   // preenchimento pinta as letras/o desenho
  return {el, def};
}
function uniqueName(base){ const names = new Set(scr().els.map(e => e.name)); if (!names.has(base)) return base; let i = 2; while (names.has(base + ' ' + i)) i++; return base + ' ' + i; }

function addAt(key, x, y){
  if (key.startsWith('minha:')) return addMinha(+key.slice(6), x, y);   // js/mesclar.js
  if (key.startsWith('objeto:')) return addObjeto(key.slice(7), x, y);   // js/objetos.js
  if (key.startsWith('repoimg:')) return addImagemRepo(+key.slice(8), x, y);   // js/imagens.js
  const S = scr(), {el, def} = createEl(key);
  el.name = uniqueName(el.name); estiloNovo(el);   // estilo padrão (js/estilos.js)
  if (def.full) { el.w = S.w; el.x = 0; } else el.x = Math.round(x - el.w / 2);
  el.y = def.bottom ? S.h - el.h : def.top ? 0 : Math.round(y - el.h / 2);
  S.els.push(el); sel = [el.id]; commit(); render();
}
