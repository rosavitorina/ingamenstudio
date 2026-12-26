/* =====================================================================
   SALVAR / ABRIR (salvamento automático no localStorage)
   ===================================================================== */
const KEY = 'editor-telas:v1';
let warned = false;
// Aviso no topo: as alterações ficam salvas sozinhas neste navegador
function avisoSalvo(ok){
  const a = $('#autosave'); if (!a) return;
  const h = new Date().toLocaleTimeString('pt-BR', {hour: '2-digit', minute: '2-digit'});
  a.classList.toggle('erro', !ok);
  a.textContent = ok ? `✓ Salvo às ${h}` : '⚠ Não deu para salvar automaticamente: use “Salvar” para baixar o .json';
  a.title = ok ? 'Tudo o que você faz fica guardado neste navegador automaticamente. Para levar a outro computador ou guardar uma cópia, use “Salvar” (.json).'
    : 'O armazenamento do navegador encheu (imagens grandes?). Use “Salvar” para baixar o projeto em .json.';
}
/* Salvamento automático: um instante depois da última alteração (gravar 12 MB a cada clique travava a tela).
   Até ~4 MB vai para o localStorage; acima disso (projetos com imagens importadas) o localStorage recusa,
   então vai para o IndexedDB do navegador e o localStorage só guarda a marca {"idb":1}. */
const LIMITE_LS = 4e6;
let salvarDepois = null;
const falhouSalvar = () => { avisoSalvo(false); if (!warned) { warned = true; toast('Salvamento automático falhou (armazenamento cheio?). Use “Salvar .json”.'); } };
function save(){ clearTimeout(salvarDepois); salvarDepois = setTimeout(salvarAgora, 400); }
function salvarAgora(){
  clearTimeout(salvarDepois); salvarDepois = null;
  const s = JSON.stringify(project);
  if (s.length < LIMITE_LS) {
    try { localStorage.setItem(KEY, s); avisoSalvo(true); idb('delete').catch(() => {}); } catch { falhouSalvar(); }
    return;
  }
  idb('put', s).then(() => { try { localStorage.setItem(KEY, '{"idb":1}'); } catch {} avisoSalvo(true); }, falhouSalvar);
}
// sair da página com alteração ainda não gravada: grava na hora
addEventListener('pagehide', () => { if (salvarDepois) salvarAgora(); });
document.addEventListener('visibilitychange', () => { if (document.hidden && salvarDepois) salvarAgora(); });
function idb(op, valor){
  return new Promise((ok, erro) => {
    let r; try { r = indexedDB.open('editor-telas', 1); } catch (e) { return erro(e); }
    r.onupgradeneeded = () => r.result.createObjectStore('projeto');
    r.onerror = () => erro(r.error);
    r.onsuccess = () => {
      const db = r.result, t = db.transaction('projeto', op === 'get' ? 'readonly' : 'readwrite'), st = t.objectStore('projeto');
      const q = op === 'get' ? st.get(KEY) : op === 'put' ? st.put(valor, KEY) : st.delete(KEY);
      t.oncomplete = () => { db.close(); ok(q.result); };
      t.onerror = t.onabort = () => { db.close(); erro(t.error); };
    };
  });
}
// Projeto guardado (localStorage ou, se for grande, IndexedDB); null se não houver
async function carregarSalvo(){
  let s = null; try { s = JSON.parse(localStorage.getItem(KEY)); } catch {}
  if (s && s.idb === 1) try { s = JSON.parse(await idb('get') || 'null'); } catch { s = null; }
  return s;
}
function validProject(p){ return p && Array.isArray(p.screens) && p.screens.length && p.screens.every(s => s && s.id && Array.isArray(s.els) && s.w > 0 && s.h > 0 && Number.isFinite(+s.w) && Number.isFinite(+s.h)); }
// Só preenche o que falta: um projeto completo volta idêntico ao que foi salvo
function completarP(e){
  const base = mergeP({}, isTextual(e)); if (!e.p || typeof e.p !== 'object') e.p = {};
  for (const k in base) if (e.p[k] === undefined || e.p[k] === null) e.p[k] = base[k];
  for (const k of ['fill', 'shadow', 'anim']) if (typeof e.p[k] !== 'object') e.p[k] = base[k];
  for (const k of ['shadow', 'anim']) for (const j in base[k]) if (e.p[k][j] === undefined || e.p[k][j] === null) e.p[k][j] = base[k][j];
}
/* Tudo o que vai cru para o HTML do editor passa por aqui ao abrir, inclusive peças mescladas e Minhas formas: kind de
   uma lista fixa, SVG e texto rico limpos, CSS bruto limpo (o arquivo pode ter sido feito à mão para rodar script no Studio). */
/* Campo de p que vai para CSS ou atributo: número continua número e texto não tem como sair do valor. Os campos de
   conteúdo (texto, rico, SVG, CSS livre, máscara) têm limpeza própria logo abaixo. */
const P_LIVRES = new Set(['text', 'html', 'svg', 'css', 'mask', 'font', 'src', 'href', 'link']);   // link: id, conferido no fim de normalizarProjeto
const P_NUMEROS = new Set(['value', 'sw', 'strokeW', 'points', 'inner', 'pos']);
const textoSeguro = v => v.length <= 500 && balanceado(v) && !temIf(v) && !/["'<>\\;{}\u0000-\u001f]|url\s*\(|\/\*/i.test(v);   // controle: o desfazer usa \u0001
function limparValores(o, base = {}){
  for (const k of Object.keys(o)) {
    const v = o[k], b = base[k];
    if (k === 'stops' && !Array.isArray(v)) { delete o[k]; continue; }
    if (v && typeof v === 'object') {
      if (b !== undefined && b !== null && typeof b !== 'object') { delete o[k]; continue; }   // objeto no lugar de cor ou número derruba o desenho
      limparValores(v, b || {});
      if (k === 'stops') o[k] = v.filter(s => typeof s?.c === 'string');
      continue;
    }
    if (typeof b === 'string' && (typeof v === 'number' || typeof v === 'boolean')) { if (P_LIVRES.has(k)) o[k] = String(v); else delete o[k]; continue; }   // link: projeto antigo tem o id como número
    if (typeof b === 'number' || P_NUMEROS.has(k)) { if (v !== null && v !== undefined && !Number.isFinite(+v)) delete o[k]; else if (typeof v === 'string' && v.trim() !== '') o[k] = +v; continue; }
    if (typeof v === 'string' && !P_LIVRES.has(k) && !textoSeguro(v)) delete o[k];
    // src vai para url("…") no CSS: aspas e barra viram %XX (um data:SVG com aspas continua valendo como imagem)
    if (k === 'src' && typeof v === 'string') o[k] = v.replace(/"/g, '%22').replace(/\\/g, '%5C').replace(/[\u0000-\u001f]/g, '');   // quebra de página (\f) também encerra o texto no CSS
  }
}
function limparElemento(e){
  if (e.p && typeof e.p === 'object') limparValores(e.p, mergeP({}, isTextual(e)));
  completarP(e);
  for (const k of ['x', 'y']) e[k] = Number.isFinite(+e[k]) ? +e[k] : 0;
  for (const k of ['w', 'h']) e[k] = +e[k] > 0 && Number.isFinite(+e[k]) ? +e[k] : 1;
  for (const k of ['pw', 'ph']) if (k in e) e[k] = +e[k] > 0 ? +e[k] : e[k === 'pw' ? 'w' : 'h'];
  e.name = String(e.name || e.kind); e.tag = TAGS_OK.has(e.tag) ? e.tag : 'div';
  if (e.lockedSecs !== undefined) e.lockedSecs = Array.isArray(e.lockedSecs) ? e.lockedSecs.filter(x => typeof x === 'string') : [];
  if (e.group !== undefined && !idSeguro(e.group)) delete e.group;
  const q = e.p;
  if (typeof q.svg === 'string' && q.svg) q.svg = cleanSVG(q.svg); else if (q.svg !== undefined) q.svg = '';
  if (typeof q.html === 'string') q.html = limparRico(q.html); else delete q.html;
  if (q.fill?.type === 'raw') q.fill.css = cssFundo(q.fill.css);
  if (q.mask) q.mask = cssMascara(q.mask);
  if (e.kind === 'image' && typeof q.src !== 'string') q.src = '';
  if (typeof q.src === 'string' && urlPerigosa(q.src)) q.src = '';
  if (q.href !== undefined && (typeof q.href !== 'string' || q.href.length > 2048 || urlPerigosa(q.href))) delete q.href;
  if (q.linkSem !== undefined && !['nenhuma', 'ambiguo', 'mesma', 'fora', 'rota'].includes(q.linkSem)) delete q.linkSem;
  if (q.linkManual !== undefined && q.linkManual !== true) delete q.linkManual;
  if (typeof q.font === 'string') q.font = q.font.replace(/[^\w\s-]/g, '').trim() || 'Inter';   // mesma regra da captura
  if (e.kind === 'merge') e.parts = (Array.isArray(e.parts) ? e.parts : []).filter(c => c && typeof c === 'object' && KINDS.has(c.kind)).map(limparElemento);
  return e;
}
/* Completa um projeto aberto de arquivo (ou salvo por uma versão antiga): propriedades que faltam ganham o
   valor padrão, para o desenho não quebrar no meio (antes, um elemento sem p.shadow, por exemplo, derrubava a tela
   inteira), e ids repetidos ou fora do padrão ganham um novo (com id repetido, clicar num elemento selecionava outro). */
// Estilo padrão (js/estilos.js): copiado para cada elemento novo da paleta, então passa pela mesma limpeza. Só o que
// é de um grupo conhecido fica; não completa com os valores padrão (o padrão guarda só o que a pessoa escolheu).
function limparPadroes(styles){
  if (!styles || typeof styles !== 'object' || Array.isArray(styles)) return undefined;
  const out = {};
  for (const cat of Object.keys(styles).filter(c => Object.hasOwn(ESTILOS, c))) {   // ordem do arquivo: salvar e abrir devolve igual
    const def = ESTILOS[cat], st = styles[cat]; if (!st || typeof st !== 'object' || !st.props || typeof st.props !== 'object') continue;
    const grupos = (Array.isArray(st.grupos) ? st.grupos : []).filter(g => def.grupos.some(d => d[0] === g));
    const chaves = new Set(def.grupos.filter(d => grupos.includes(d[0])).flatMap(d => d[2]));
    const props = Object.fromEntries(Object.entries(st.props).filter(([k]) => chaves.has(k)));
    limparValores(props, mergeP({}, cat === 'text'));
    if (props.fill && typeof props.fill === 'object') { if (props.fill.type === 'raw') props.fill.css = cssFundo(props.fill.css); } else delete props.fill;
    if (props.shadow !== undefined && (typeof props.shadow !== 'object' || !props.shadow)) delete props.shadow;
    if (typeof props.font === 'string') props.font = props.font.replace(/[^\w\s-]/g, '').trim() || 'Inter'; else delete props.font;
    if (grupos.length) out[cat] = {grupos, props};
  }
  return Object.keys(out).length ? out : undefined;
}
// O original da importação (screen.original) entra como uma tela: mesma limpeza, ids próprios (não colidem com os da
// tela, que nasceram iguais por ser cópia) e vínculos só com id simples.
// De onde a tela veio (js/vinculos.js): um esquema só, com texto curto e número; o resto sai
function limparOrigem(o){
  if (!o || typeof o !== 'object' || typeof o.url !== 'string' || o.url.length > 2048) return undefined;
  const out = {url: o.url};
  for (const k of ['raiz', 'base', 'repo', 'caminho']) if (typeof o[k] === 'string' && o[k].length <= 2048) out[k] = o[k];
  if (Number.isFinite(+o.estado) && +o.estado > 0) out.estado = +o.estado;
  return out;
}
function limparOriginal(o){
  if (!o || typeof o !== 'object' || !Array.isArray(o.els) || !tamanhoOk(o.w, o.h)) return undefined;   // limite: vira iframe desse tamanho
  const ids = new Set(), fill = o.fill && typeof o.fill === 'object' ? o.fill : solid('#ffffff');
  limparValores(fill, BASE.fill); if (fill.type === 'raw') fill.css = cssFundo(fill.css);
  const els = o.els.filter(e => e && typeof e === 'object' && KINDS.has(e.kind)).map(e => {
    e.id = idSeguro(String(e.id ?? '')) && !ids.has(String(e.id)) ? String(e.id) : uid(); ids.add(e.id);
    limparElemento(e); if (e.p.link && !idSeguro(String(e.p.link))) e.p.link = '';
    return e;
  });
  return {w: +o.w, h: +o.h, fill, els};
}
function normalizarProjeto(p){
  semProto(p);
  const ids = new Set(), telas = new Map();   // telas: id antigo (inseguro) -> novo, para os vínculos seguirem a tela
  const novoId = id => { const n = idSeguro(id) && !ids.has(id) ? id : uid(); ids.add(n); return n; };
  p.name = String(p.name || 'Projeto');
  if (p.rulerUnit !== undefined && !Object.hasOwn(PX_POR, p.rulerUnit)) delete p.rulerUnit;
  if (Array.isArray(p.fontLinks)) p.fontLinks = p.fontLinks.filter(fonteConfiavel); else delete p.fontLinks;
  if (p.minhas && !Array.isArray(p.minhas)) delete p.minhas;
  if (p.styles !== undefined) { p.styles = limparPadroes(p.styles); if (!p.styles) delete p.styles; }
  if (p.minhas) p.minhas = p.minhas.filter(m => m && typeof m === 'object' && KINDS.has(m.kind)).map(limparElemento);
  if (p.imagensRepo) p.imagensRepo = Array.isArray(p.imagensRepo) ? p.imagensRepo.filter(m => m && /^data:image\//.test(m.src) && !/["'\\\s]/.test(m.src) && m.w > 0 && m.h > 0).map(m => ({...m, nome: String(m.nome || 'imagem')})) : undefined;
  if (Array.isArray(p.fontFaces)) p.fontFaces = p.fontFaces.map(cleanFontFace).filter(Boolean); else delete p.fontFaces;
  p.screens.forEach(s => {
    const antigo = String(s.id); s.id = novoId(antigo); if (!idSeguro(antigo)) telas.set(antigo, s.id);
    s.w = +s.w; s.h = +s.h;   // validProject já exige > 0; aqui o texto vira número antes de ir para o HTML
    if (s.fill && typeof s.fill === 'object') limparValores(s.fill, BASE.fill);
    if (s.fill?.type === 'raw') s.fill.css = cssFundo(s.fill.css);
    s.name = String(s.name || 'Tela'); if (!s.fill || typeof s.fill !== 'object') s.fill = solid('#ffffff');
    if (s.guides) s.guides = Array.isArray(s.guides) ? s.guides.filter(g => g && (g.o === 'h' || g.o === 'v') && Number.isFinite(+g.pos)).map(g => ({o: g.o, pos: +g.pos})) : undefined;
    if (!s.guides) delete s.guides;
    s.els = s.els.filter(e => e && typeof e === 'object' && KINDS.has(e.kind)).map(e => {
      e.id = novoId(e.id == null ? '' : String(e.id));
      return limparElemento(e);
    });
    s.origem = limparOrigem(s.origem); if (!s.origem) delete s.origem;
    s.original = limparOriginal(s.original);
    if (!s.original) delete s.original;
    if (s.originalEsquecido !== undefined && s.originalEsquecido !== true) delete s.originalEsquecido;
  });
  // vínculo para uma tela que trocou de id segue a tela; id que não pode ser de tela nenhuma vira "sem vínculo"
  p.screens.forEach(s => comPecas(s.els).forEach(e => {
    const l = e.p.link ? String(e.p.link) : '';   // projeto antigo feito à mão pode ter o id como número
    e.p.link = telas.has(l) ? telas.get(l) : idSeguro(l) ? l : '';
  }));
  return p;
}
