/* =====================================================================
   AÇÕES: desfazer, alinhar, duplicar, copiar/colar, ordem, excluir
   ===================================================================== */
let hist = [], hi = -1;
/* Cada passo do desfazer é uma foto do projeto em texto. Imagens embutidas e SVGs grandes se repetem em todas as
   fotos: ficam guardados uma vez só (GRANDES) e a foto leva só o número. Assim um projeto de 12 MB com imagens
   tem dezenas de passos de desfazer em vez de 4, e cada ação fica mais rápida. */
const GRANDES = new Map(), GRANDES_V = [], MARCA = '\u0001';
const fotoProjeto = () => JSON.stringify(project, (k, v) => {
  if (typeof v !== 'string' || v.length < 400) return v;
  let i = GRANDES.get(v); if (i === undefined) { i = GRANDES_V.push(v) - 1; GRANDES.set(v, i); }
  return MARCA + i;
});
const lerFoto = s => JSON.parse(s, (k, v) => typeof v === 'string' && v[0] === MARCA && /^\u0001\d+$/.test(v) ? GRANDES_V[+v.slice(1)] : v);
function commit(){
  const s = fotoProjeto();
  if (s === hist[hi]) return;
  hist = hist.slice(0, hi + 1); hist.push(s);
  if (hist.length > 150) hist.shift();
  // projetos com muitas imagens embutidas (importações do GitHub) ocupam MBs por passo: limita a memória do desfazer
  let total = hist.reduce((t, h) => t + h.length, 0);
  while (hist.length > 2 && total > 6e7) total -= hist.shift().length;
  hi = hist.length - 1; save();
}
function restore(){ project = lerFoto(hist[hi]); if (!project.screens.find(s => s.id === cur)) cur = project.screens[0].id; sel = sel.filter(byId); render(); save(); }
const undo = () => { if (hi > 0) { hi--; restore(); } };
const redo = () => { if (hi < hist.length - 1) { hi++; restore(); } };

function alignSel(a){
  const els = selEls().filter(e => !e.locked); if (!els.length) return toast('Os elementos trancados não se movem. Destranque no cadeado.');
  const S = scr(), ref = els.length === 1 ? {x:0, y:0, w:S.w, h:S.h} : bbox(els);
  els.forEach(el => {   // alinha pela parte visível
    const r = visRect(el);
    if (a === 'al-l') el.x += ref.x - r.x; if (a === 'al-c') el.x += Math.round(ref.x + (ref.w - r.w) / 2) - r.x; if (a === 'al-r') el.x += ref.x + ref.w - r.w - r.x;
    if (a === 'al-t') el.y += ref.y - r.y; if (a === 'al-m') el.y += Math.round(ref.y + (ref.h - r.h) / 2) - r.y; if (a === 'al-b') el.y += ref.y + ref.h - r.h - r.y;
  });
  if (a === 'dist-h' || a === 'dist-v') {
    const H = a === 'dist-h', k = H ? 'x' : 'y', s = H ? 'w' : 'h', list = els.map(e => ({e, r: visRect(e)})).sort((p, q) => p.r[k] - q.r[k]);
    const total = list.reduce((t, o) => t + o.r[s], 0), gap = (ref[s] - total) / (list.length - 1);
    let pos = ref[k]; list.forEach(o => { o.e[k] += Math.round(pos) - o.r[k]; pos += o.r[s] + gap; });
  }
  commit(); render();
}
function duplicate(){
  const S = scr(), copies = selEls().map(el => { const c = clone(el); c.id = uid(); c.x += 16; c.y += 16; c.locked = false; c.name = uniqueName(el.name); return c; });
  if (!copies.length) return;
  regroup(copies); S.els.push(...copies); sel = copies.map(c => c.id); commit(); render();
}
function copySel(){ if (sel.length) { clip = {from:cur, els:clone(selEls())}; toast(`${clip.els.length} copiado(s)`); } }
function paste(){
  if (!clip) return; const S = scr(), off = clip.from === cur ? 16 : 0;
  // colado em outra tela, o link original da página de onde veio não vale mais (seria resolvido contra a página errada)
  const els = clone(clip.els).map(el => { el.id = uid(); el.x += off; el.y += off; if (clip.from !== cur) semLinkDeOrigem(el); return el; });
  regroup(els); S.els.push(...els); sel = els.map(e => e.id); clip.els.forEach(e => { e.x += off; e.y += off; }); commit(); render();
}
// Cadeado: trava a posição e o tamanho (a seleção toda de uma vez)
function toggleLock(){
  const l = selEls(); if (!l.length) return;
  const v = !l.every(e => e.locked); l.forEach(e => e.locked = v);
  commit(); render(); toast(v ? 'Posição trancada. Clique no cadeado para destrancar.' : 'Destrancado');
}
function delSel(){ if (!sel.length) return; const S = scr(); S.els = S.els.filter(e => !sel.includes(e.id)); sel = []; commit(); render(); }
function order(dir){
  const S = scr(), moving = selEls(); if (!moving.length) return;
  S.els = S.els.filter(e => !sel.includes(e.id));
  dir > 0 ? S.els.push(...moving) : S.els.unshift(...moving);
  commit(); render();
}
/* Avançar / Recuar um passo: passa por cima (ou por baixo) do próximo elemento que encosta na seleção,
   para cada clique mudar algo visível (pular um elemento lá do outro lado da tela não muda nada).
   Se o vizinho é de um grupo, passa pelo grupo inteiro. */
function passoOrdem(dir){
  const S = scr(), moving = selEls(); if (!moving.length) return;
  const resto = S.els.filter(e => !sel.includes(e.id)), idx = moving.map(e => S.els.indexOf(e));
  const b = bbox(moving), toca = e => { if (e.hidden) return false; const r = visRect(e); return r.x < b.x + b.w && r.x + r.w > b.x && r.y < b.y + b.h && r.y + r.h > b.y; };
  // candidatos na direção pedida, do mais perto ao mais longe
  const lim = dir > 0 ? Math.max(...idx) : Math.min(...idx);
  const lado = S.els.filter((e, i) => !sel.includes(e.id) && (dir > 0 ? i > lim : i < lim));
  if (dir < 0) lado.reverse();
  if (!lado.length) return toast(dir > 0 ? 'Já está na frente de tudo' : 'Já está atrás de tudo');
  let alvo = lado.find(toca) || lado[0];
  if (alvo.group) { const g = resto.filter(e => e.group === alvo.group); alvo = dir > 0 ? g[g.length - 1] : g[0]; }
  const pos = resto.indexOf(alvo) + (dir > 0 ? 1 : 0);
  S.els = [...resto.slice(0, pos), ...moving.sort((p, q) => S.els.indexOf(p) - S.els.indexOf(q)), ...resto.slice(pos)];
  commit(); render();
}
// Menu "Colocar logo acima de…": id do elemento, ou '' para ir ao fundo de tudo
function colocarAcima(id){
  const S = scr(), moving = selEls().sort((p, q) => S.els.indexOf(p) - S.els.indexOf(q)); if (!moving.length) return;
  const resto = S.els.filter(e => !sel.includes(e.id)), pos = id ? resto.indexOf(byId(id)) + 1 : 0;
  if (id && pos === 0) return;
  S.els = [...resto.slice(0, pos), ...moving, ...resto.slice(pos)];
  commit(); render();
}
document.addEventListener('change', e => { if (e.target.id === 'ordemSel') colocarAcima(e.target.value === '_fundo' ? '' : e.target.value); });
function rotateDevice(){ const S = scr(); [S.w, S.h] = [S.h, S.w]; commit(); render(); fitZoom(); }

document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const a = b.dataset.act;
  if (a.startsWith('al-') || a.startsWith('dist-')) return alignSel(a);
  ({
    group: groupSel, ungroup: ungroupSel, merge: mesclar, mergedown: () => mesclarComBaixo(), separar, salvarforma: salvarForma, fliph: () => espelhar('h'), flipv: () => espelhar('v'),
    addstop: () => { const o = target(), f = o && getPath(o, b.dataset.pre); if (!f) return; f.stops ||= [{c: f.c1, pos: 0}, {c: f.c2 || '#ff4f9a', pos: 100}]; f.stops.splice(Math.ceil(f.stops.length / 2), 0, {c: f.stops[0].c, pos: 50}); f.stops.sort((p, q) => p.pos - q.pos); commit(); renderStage(); renderInspector(); },
    delstop: () => { const o = target(), f = o && getPath(o, b.dataset.pre); if (!f?.stops || f.stops.length <= 2) return; f.stops.splice(+b.dataset.i, 1); commit(); renderStage(); renderInspector(); },
    sombra: () => {   // atalhos de direção da sombra: mexem em X, Y e Espalhar a partir do desfoque atual
      const tipo = b.dataset.s;
      selEls().forEach(el => {
        const s = el.p.shadow, d = Math.max(4, s.blur || 24);
        const a = Math.max(s.a || 0, .2);   // com o espalhar negativo a sombra encolhe: não deixa ficar apagada
        const novo = {volta: {y: 0, spread: 0, soft: 3}, baixo: {y: Math.round(d / 3), spread: -Math.round(d / 6), soft: 4, a: Math.max(a, .3)},
          alta: {y: Math.round(d / 2), spread: -Math.round(d / 8), soft: 5, a: Math.max(a, .35)}}[tipo];
        if (novo) Object.assign(s, {on: true, x: 0, a}, novo);
      });
      commit(); renderStage(); renderInspector();
    },
    undo, redo, rotate: rotateDevice, dup: duplicate, del: delSel, front: () => order(1), back: () => order(-1), fwd: () => passoOrdem(1), bwd: () => passoOrdem(-1),
    zin: () => setZoom(zoom * 1.2), zout: () => setZoom(zoom / 1.2), zfit: fitZoom, help: showHelp,
    blob: () => { selEls()[0].p.blob = randBlob(); commit(); renderStage(); },
    imgpasta: escolherPasta,
    savejson: salvarJson,
    open: showImportar,   // pergunta: do computador ou do GitHub (js/exportacao.js)
    preview: abrirPrevia,
    export: showExport, close: () => $('#modal').classList.remove('on'),
    copycode: () => { navigator.clipboard.writeText($('#code').value).then(() => toast('Código copiado'), () => { $('#code').select(); toast('Selecionado: use Ctrl+C'); }); },
    dlhtml: () => download('index.html', $('#code').value, 'text/html'),
    dlpng: baixarPng,
    textos: () => abrirTextos(),   // js/textos-ponte.js
    lock: toggleLock, lockall: toggleLockAll, cutr: () => startCutTool('r'), cute: () => startCutTool('e'), subtract: () => subtractTop(false), subtractkeep: () => subtractTop(true), uncut: clearCuts,
    grot: () => girarSelecao(parseFloat($('#gRot').value) || 0), gscale: () => escalarSelecao(parseFloat($('#gScale').value) || 100),
    estdef: usarComoPadrao, esttela: () => aplicarPadrao('tela'), estproj: () => aplicarPadrao('projeto'), estlimpa: limparPadrao,
    ajustarimg: ajustarCaixaImagem,
    capture: showCapture, navegar: showNavegar, implink: linkImportar, github: showGithub, ghlist: ghListar, ghimport: ghImportar, ghinterativo: pedirInterativo, ghabrir: abrirMarcada,
    emoadd: () => { const v = $('#emoIn').value.trim(); if (!v) return toast('Digite ou cole um emoji (Win + .)'); const S = scr(); addAt('emoji:' + v, S.w / 2, S.h / 2); $('#emoIn').value = ''; },
    tema: showTema, tematroca: () => trocarTema(b.dataset.tema),   // js/tema.js
    impfile: () => { $('#modal').classList.remove('on'); $('#fileOpen').click(); },
    imppaste: () => { try { const d = JSON.parse($('#capPaste').value); if (!d.editorTelasCaptura) throw 0; importCapture(d); } catch { toast('Isso não parece uma captura. Cole o conteúdo copiado pelo favorito.'); } },
  })[a]?.();
});

$('#fileOpen').onchange = async e => {
  const arquivos = [...e.target.files]; e.target.value = '';
  for (const f of arquivos) {
    const t = await f.text();
    try { const p = JSON.parse(t); if (p.editorTelasCaptura) { importCapture(p); continue; } if (!validProject(p)) throw 0; project = normalizarProjeto(p); cur = p.screens[0].id; sel = []; ensureFonts(); commit(); render(); fitZoom(); toast('Projeto aberto'); avisoImagens(); }
    catch { toast('Arquivo inválido: não é um projeto deste editor.'); }
  }
};
$('#device').onchange = e => { if (e.target.value === 'custom') return; const d = DEVICES[+e.target.value], S = scr(); S.w = d[1]; S.h = d[2]; commit(); render(); fitZoom(); };
$('#device').innerHTML = DEVICES.map((d, i) => `<option value="${i}">${d[0]}</option>`).join('') + '<option value="custom">Personalizado (Inspetor)</option>';
$('#gridOn').onchange = $('#gridSize').onchange = $('#midOn').onchange = $('#rulOn').onchange = renderStage;
$('#rulUnit').onchange = e => { project.rulerUnit = e.target.value; commit(); renderStage(); };

const typing = e => e.target.isContentEditable || ['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName);
// A prévia abre num iframe sandbox (origem opaca) dentro de uma página de texto fixo: o blob: tem a origem do Studio e,
// sem o iframe, um script vindo do projeto leria o localStorage (onde fica o token do GitHub).
function abrirPreviaAba(id = cur){
  const pg = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Prévia</title>
<style>html,body{margin:0;height:100%;background:#fff}iframe{border:0;width:100%;height:100%;display:block}</style></head>
<body><iframe sandbox="allow-scripts" title="Prévia" srcdoc="${esc(exportHTML(id))}"></iframe></body></html>`;
  window.open(URL.createObjectURL(new Blob([pg], {type: 'text/html'})));
}
function salvarJson(){ download(slug(project.name) + '.json', JSON.stringify(project, null, 2), 'application/json'); }
addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 's') { e.preventDefault(); return salvarJson(); }   // Ctrl+S baixa o projeto (.json), até de dentro de um campo
  if (previaAberta()) { if (e.key === 'Escape') { e.preventDefault(); fecharPrevia(); } return; }   // com a prévia por cima, o editor escondido não recebe atalho
  if (interativoAberto()) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); fecharInterativo(); } return; }   // senão a mesma tecla fecharia também o diálogo para onde ele volta
  if (typing(e)) return;
  if (e.key === ' ' && e.target.closest?.('button,summary,a[href]')) return;   // Espaço ativa o botão focado (teclado); o atalho de pan fica para o resto
  const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (e.key === ' ') { space = true; document.body.classList.add('space'); e.preventDefault(); return; }
  if (c && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); }
  else if (c && k === 'y') { e.preventDefault(); redo(); }
  else if (c && k === 'g') { e.preventDefault(); e.shiftKey ? ungroupSel() : groupSel(); }
  else if (c && k === 'e') { e.preventDefault(); e.shiftKey || sel.length === 1 ? mesclarComBaixo() : mesclar(); }
  else if (!c && e.shiftKey && k === 'h' && sel.length) espelhar('h');
  else if (!c && e.shiftKey && k === 'v' && sel.length) espelhar('v');
  else if (c && k === 'd') { e.preventDefault(); duplicate(); }
  else if (c && k === 'c') copySel();
  else if (c && k === 'v') paste();
  else if (c && k === 'l') { e.preventDefault(); toggleLock(); }
  else if (c && k === 'a') { e.preventDefault(); sel = scr().els.filter(x => !x.hidden && !x.locked).map(x => x.id); afterSel(); }
  else if (c && (e.key === ']' || e.key === '}')) { e.preventDefault(); e.shiftKey ? order(1) : passoOrdem(1); }
  else if (c && (e.key === '[' || e.key === '{')) { e.preventDefault(); e.shiftKey ? order(-1) : passoOrdem(-1); }
  else if (k === 'delete' || k === 'backspace') { e.preventDefault(); delSel(); }
  else if (k === 'escape') { if (cutTool) setCutTool(null); sel = []; afterSel(); $('#modal').classList.remove('on'); }
  else if (e.key === '?') showHelp();
  else if (e.key.startsWith('Arrow') && sel.length) {
    e.preventDefault(); const d = e.shiftKey ? 10 : 1;
    selEls().filter(x => !x.locked).forEach(el => { if (e.key === 'ArrowLeft') el.x -= d; if (e.key === 'ArrowRight') el.x += d; if (e.key === 'ArrowUp') el.y -= d; if (e.key === 'ArrowDown') el.y += d; updateNode(el); });
    drawOverlay(); clearTimeout(keyT); keyT = setTimeout(() => { commit(); renderInspector(); }, 300);
  }
});
let keyT;
addEventListener('keyup', e => { if (e.key === ' ') { space = false; document.body.classList.remove('space'); } });
