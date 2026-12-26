/* =====================================================================
   PRÉVIA (issue #24): painel dentro do Studio com zoom e comparação com o original da importação.
   Cada vista é um iframe sandbox (origem opaca) com o HTML exportado; quem escala é o painel, por transform.
   ===================================================================== */
const PREVIA = {zoom: 1, modo: 'atual', telaId: null, dims: {atual: null, orig: null}, origem: null, ajustado: true};
const pvEl = id => document.getElementById(id);
const pvTela = () => project.screens.find(s => s.id === PREVIA.telaId) || scr();

function htmlOriginal(s){
  return exportHTML(s.id, {semAjuste: true, telas: [{id: s.id, name: s.name + ' (original)', w: s.original.w, h: s.original.h, fill: s.original.fill, els: s.original.els}]});
}
function abrirPrevia(){
  PREVIA.telaId = cur; PREVIA.modo = 'atual'; PREVIA.origem = document.activeElement;
  PREVIA.dims.atual = {w: scr().w, h: scr().h};
  pvEl('pvAtual').querySelector('iframe').srcdoc = exportHTML(cur, {semAjuste: true});
  pvEl('previa').classList.add('on');
  // o resto da página sai do Tab e do leitor de tela: com iframes no painel, uma trava de teclado não basta
  [...document.body.children].forEach(n => { if (n.id !== 'previa' && n.id !== 'toast' && n.tagName !== 'SCRIPT') n.inert = true; });
  atualizarModo();
  requestAnimationFrame(() => { ajustarPrevia(); pvEl('previa').querySelector('[data-pv="fechar"]').focus({preventScroll: true}); });
}
function fecharPrevia(){
  pvEl('previa').classList.remove('on');
  [...document.body.children].forEach(n => { n.inert = false; });
  document.querySelectorAll('#previa iframe').forEach(f => f.removeAttribute('srcdoc'));
  PREVIA.origem?.focus?.({preventScroll: true}); PREVIA.origem = null;
}
const previaAberta = () => pvEl('previa')?.classList.contains('on');

// Original da tela que está na vista: botões, motivo e a vista do original (ou o aviso, para nunca comparar telas diferentes)
function atualizarModo(){
  const S = pvTela(), tem = !!S.original, comparar = PREVIA.modo === 'comparar';
  const motivo = tem ? '' : S.originalEsquecido ? 'O original foi esquecido.' : 'Esta tela não tem a captura original (não foi importada, ou foi importada antes desta versão).';
  pvEl('pvMotivo').textContent = motivo;
  const bComparar = document.querySelector('#previa [data-pv="comparar"]');
  bComparar.disabled = !tem && !comparar;   // já comparando, continua clicável para voltar
  document.querySelector('#previa [data-pv="esquecer"]').disabled = !tem;
  document.querySelector('#previa [data-pv="atual"]').setAttribute('aria-pressed', String(!comparar));
  bComparar.setAttribute('aria-pressed', String(comparar));
  const vistaO = pvEl('pvOriginal'), frameO = vistaO.querySelector('iframe'), aviso = vistaO.querySelector('.pvAviso');
  vistaO.hidden = !comparar; vistaO.parentElement.classList.toggle('comparando', comparar);
  if (comparar && tem) {
    const html = htmlOriginal(S); if (frameO.srcdoc !== html) frameO.srcdoc = html;
    frameO.hidden = false; aviso.hidden = true; PREVIA.dims.orig = {w: S.original.w, h: S.original.h};
  } else if (comparar) {
    frameO.removeAttribute('srcdoc'); frameO.hidden = true; aviso.hidden = false; PREVIA.dims.orig = null;
    const inv = vistaO.querySelector('.involucro'); inv.style.width = inv.style.height = '0';   // nada da tela anterior atrás do aviso
  }
  aplicarZoomPrevia();
}
function aplicarZoomPrevia(){
  const z = PREVIA.zoom;
  [['pvAtual', PREVIA.dims.atual], ['pvOriginal', PREVIA.dims.orig]].forEach(([id, d]) => {
    if (!d) return;
    const inv = pvEl(id).querySelector('.involucro'), f = inv.querySelector('iframe');
    inv.style.width = R(d.w * z) + 'px'; inv.style.height = R(d.h * z) + 'px';
    f.style.width = d.w + 'px'; f.style.height = d.h + 'px'; f.style.transform = `scale(${R(z * 1e4) / 1e4})`;
  });
  pvEl('pvZoom').textContent = Math.round(z * 100) + '%';
}
function zoomPrevia(z, ajustado = false){ PREVIA.zoom = Math.min(4, Math.max(0.1, z)); PREVIA.ajustado = ajustado; aplicarZoomPrevia(); }
// Ajustar não amplia: com duas vistas, usa a maior largura e a maior altura, para as duas terem a mesma escala
function ajustarPrevia(){
  const ds = [PREVIA.dims.atual, PREVIA.modo === 'comparar' ? PREVIA.dims.orig : null].filter(Boolean); if (!ds.length) return;
  const v = pvEl('pvAtual'), cs = getComputedStyle(v);
  const lw = v.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), lh = v.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
  // em tela estreita as vistas ficam empilhadas e rolam na vertical: ajustar pela altura deixaria a tela minúscula
  const pelaAltura = innerWidth > 860 ? lh / Math.max(...ds.map(d => d.h)) : Infinity;
  zoomPrevia(Math.min(1, lw / Math.max(...ds.map(d => d.w)), pelaAltura), true);
}
// Em Ajustar, a prévia acompanha a janela e a troca de tela; zoom escolhido à mão fica como está
addEventListener('resize', () => { if (previaAberta() && PREVIA.ajustado) ajustarPrevia(); });

document.addEventListener('click', e => {
  const b = e.target.closest('#previa [data-pv]'); if (!b || b.disabled) return;
  const a = b.dataset.pv;
  if (a === 'menos') zoomPrevia(PREVIA.zoom / 1.2);
  else if (a === 'mais') zoomPrevia(PREVIA.zoom * 1.2);
  else if (a === 'ajustar') ajustarPrevia();
  else if (a === 'cem') zoomPrevia(1);
  else if (a === 'atual' || a === 'comparar') { PREVIA.modo = a; atualizarModo(); if (PREVIA.ajustado) requestAnimationFrame(ajustarPrevia); }
  else if (a === 'esquecer') { const S = pvTela(); delete S.original; S.originalEsquecido = true; commit(); PREVIA.modo = 'atual'; atualizarModo();
    if (PREVIA.ajustado) ajustarPrevia(); toast('Original esquecido. Para desfazer, feche a prévia e use Ctrl+Z.'); }
  else if (a === 'aba') abrirPreviaAba(PREVIA.telaId);
  else if (a === 'fechar') fecharPrevia();
});
// Mensagens dos iframes da prévia: só das duas vistas (e.source), e só dados (tipo, id, tamanho)
addEventListener('message', e => {
  if (!previaAberta()) return;
  const fAtual = pvEl('pvAtual').querySelector('iframe'), fOrig = pvEl('pvOriginal').querySelector('iframe');
  if (e.source !== fAtual.contentWindow && e.source !== fOrig.contentWindow) return;
  const m = e.data || {};
  if (m.tipo === 'previa-esc') return fecharPrevia();
  if (m.tipo !== 'previa-tela' || e.source !== fAtual.contentWindow) return;
  const S = project.screens.find(s => s.id === String(m.id)); if (!S) return;
  const mudou = S.id !== PREVIA.telaId;
  PREVIA.telaId = S.id; PREVIA.dims.atual = {w: +m.w || S.w, h: +m.h || S.h};
  if (mudou) atualizarModo(); else aplicarZoomPrevia();
  if (mudou && PREVIA.ajustado) ajustarPrevia();
});
/* Mesma área nas duas vistas: rolar uma rola a outra. O scroll que a própria sincronização provocou na outra (o eco)
   é ignorado, para a vista mais curta, parada no fim dela, não puxar de volta a mais longa. Só se espera eco quando a
   outra de fato mudou de posição (senão o navegador não dispara scroll e a espera ficaria presa). */
let pvEco = null;
['pvAtual', 'pvOriginal'].forEach((id, i, ids) => pvEl(id).addEventListener('scroll', () => {
  if (pvEco === id) { pvEco = null; return; }
  if (PREVIA.modo !== 'comparar') return;
  const a = pvEl(id), b = pvEl(ids[1 - i]), antes = [b.scrollTop, b.scrollLeft];
  b.scrollTop = a.scrollTop; b.scrollLeft = a.scrollLeft;
  if (b.scrollTop !== antes[0] || b.scrollLeft !== antes[1]) pvEco = ids[1 - i];
}));
// Shift+Tab no primeiro botão volta ao último item do painel. Tab dado dentro de uma vista não chega aqui (é de outro
// documento): o foco sai para a barra do navegador, e o inert impede que ele caia no editor escondido.
pvEl('previa').addEventListener('keydown', e => {
  if (e.key !== 'Tab') return;
  const f = [...pvEl('previa').querySelectorAll('button:not(:disabled),iframe')].filter(n => n.offsetParent !== null);
  if (!f.length) return;
  const i = f.indexOf(document.activeElement);
  if (e.shiftKey && i <= 0) { e.preventDefault(); f.at(-1).focus(); } else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
});
