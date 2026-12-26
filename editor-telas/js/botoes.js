/* =====================================================================
   FILEIRAS DE BOTÕES EMPACOTADAS POR TAMANHO
   Toda .row só de botões (Duplicar, Excluir, Espelhar, Frente, alinhar, recortar...) vira uma grade de 12 colunas:
   cada botão ocupa as colunas de que o texto precisa, os maiores entram primeiro e os menores tapam os buracos
   (primeiro encaixe, do maior para o menor). No fim, o que sobra em cada linha é repartido entre os botões dela,
   então toda linha fica cheia e alinhada. Fileiras de botões vizinhas viram um bloco só (dividem as linhas).
   Roda sozinho sempre que o painel é redesenhado ou uma seção abre.
   ===================================================================== */
const BT_COLS = 12, BT_GAP = 4;
const soBotoes = r => r.children.length > 0 && [...r.children].every(c => c.tagName === 'BUTTON');

function empacotarFileira(row){
  // junta as fileiras de botões que vêm logo depois
  for (let n = row.nextElementSibling; n && n.classList.contains('row') && !n.classList.contains('pk') && soBotoes(n); ) {
    const prox = n.nextElementSibling; row.append(...n.children); n.remove(); n = prox;
  }
  const W = row.clientWidth; if (!W) return;   // seção fechada: empacota quando abrir
  const col = (W - BT_GAP * (BT_COLS - 1)) / BT_COLS, colsPara = w => Math.min(BT_COLS, Math.max(1, Math.ceil((w + BT_GAP) / (col + BT_GAP))));
  // largura que o texto pede (mais um respiro), em colunas
  const medidas = [...row.children].map((b, i) => { const r = document.createRange(); r.selectNodeContents(b); return {b, i, n: colsPara(r.getBoundingClientRect().width + 14)}; });
  // célula comum: os botões curtos ficam todos da mesma largura (2, 3, 4 ou 6 colunas); os longos ocupam 2+ células
  const curtos = medidas.filter(m => m.n <= 6).map(m => m.n), cel = [2, 3, 4, 6].find(c => c >= Math.max(0, ...curtos)) || 6;
  const itens = medidas.map(m => ({...m, s: Math.min(BT_COLS, cel * Math.ceil(m.n / cel))}))
    .sort((p, q) => p.s - q.s || p.i - q.i);   // do menor para o maior; no mesmo tamanho, a ordem de sempre
  const linhas = [];
  for (const it of itens) {
    const l = linhas.find(l => l.livre >= it.s) || (linhas.push({livre: BT_COLS, itens: []}), linhas[linhas.length - 1]);
    l.itens.push(it); l.livre -= it.s;
  }
  row.classList.add('pk');
  for (const l of linhas) {
    // (a ordem dentro da linha já é a de sempre)
    for (let k = 0; l.livre > 0; k = (k + 1) % l.itens.length, l.livre--) l.itens[k].s++;
    l.itens.forEach(({b, s}) => { b.style.gridColumn = `span ${s}`; row.appendChild(b); });
  }
}
function empacotarBotoes(raiz = document){
  raiz.querySelectorAll('.row:not(.pk)').forEach(r => { if (r.isConnected && !r.classList.contains('pk') && soBotoes(r)) empacotarFileira(r); });
}
let btPend = 0;
new MutationObserver(() => { if (!btPend) btPend = requestAnimationFrame(() => { btPend = 0; empacotarBotoes(); }); })
  .observe(document.body, {childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'open']});
empacotarBotoes();
