/* =====================================================================
   TRANCAS DAS SEÇÕES: cada seção do Inspetor pode ser trancada (fica recolhida e travada),
   para organizar o que já está pronto. "Posição e tamanho" é o mesmo cadeado do elemento (el.locked);
   as demais ficam em el.lockedSecs. Trancado também protege contra "Aplicar a todos" e escala em grupo.
   ===================================================================== */
let SECCTX = null;   // elemento cujo Inspetor está sendo montado (uma seleção só)
const SEC_IDS = ['camada', 'pos', 'texto', 'forma', 'conteudo', 'fill', 'borda', 'sombra', 'efeitos', 'anim', 'recorte', 'estilo'];
const SEC_TITULOS = [['Camada', 'camada'], ['Posição e tamanho', 'pos'], ['Placeholder e texto', 'texto'], ['Texto', 'texto'], ['Forma', 'forma'], ['Ícone', 'conteudo'], ['Imagem', 'conteudo'],
  ['SVG', 'conteudo'], ['Progresso', 'conteudo'], ['Preenchimento', 'fill'], ['Borda e cantos', 'borda'], ['Sombra', 'sombra'], ['Efeitos', 'efeitos'], ['Animação', 'anim'],
  ['Recortar', 'recorte'], ['Estilo padrão', 'estilo']];
const secIdOf = titulo => (SEC_TITULOS.find(([t]) => titulo === t || titulo.startsWith(t + ' ')) || [])[1];
const secLocked = (el, id) => id === 'pos' ? !!el.locked : !!el.lockedSecs?.includes(id);
const allLocked = el => SEC_IDS.every(id => secLocked(el, id));
function toggleSecLock(el, id){
  if (id === 'pos') return void (el.locked = !el.locked);
  const l = new Set(el.lockedSecs || []); l.has(id) ? l.delete(id) : l.add(id); el.lockedSecs = [...l];
}
// Tranca (ou destranca) todas as seções da seleção de uma vez
function toggleLockAll(){
  const l = selEls(); if (!l.length) return;
  const v = !l.every(allLocked);
  l.forEach(e => { e.locked = v; e.lockedSecs = v ? SEC_IDS.filter(i => i !== 'pos') : []; });
  commit(); render(); toast(v ? 'Todas as seções trancadas' : 'Tudo destrancado');
}
// Qual seção cuida de cada propriedade (para "Aplicar a todos" e escala em grupo respeitarem as trancas)
const SEC_DA_PROP = {font: 'texto', color: 'texto', size: 'texto', weight: 'texto', lh: 'texto', ls: 'texto', align: 'texto', valign: 'texto', italic: 'texto', upper: 'texto', underline: 'texto', strokeW: 'texto', strokeC: 'texto', vazado: 'texto',
  fill: 'fill', borderW: 'borda', borderS: 'borda', borderC: 'borda', radius: 'borda', shadow: 'sombra', opacity: 'efeitos', glass: 'efeitos'};
const propTrancada = (el, k) => !!SEC_DA_PROP[k] && secLocked(el, SEC_DA_PROP[k]);
