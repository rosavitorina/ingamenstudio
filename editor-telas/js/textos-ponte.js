/* =====================================================================
   PONTE COM O MODO TEXTOS (texto/index.html)
   O botão Textos abre a página de reescrita já com os textos de todas as telas (um bloco por tela).
   Lá a pessoa reescreve e clica em "Aplicar no estúdio": os textos voltam para os elementos (Ctrl+Z desfaz).
   As duas páginas conversam por postMessage com a janela aberta aqui (funciona também abrindo do disco).
   ===================================================================== */
let janelaTextos = null;
const TIPO_TEXTO = {h1: 'h1', h2: 'h2', h3: 'h3', button: 'button', a: 'a'};

function textosDoProjeto(){
  const itens = [];
  project.screens.forEach(S => comPecas(S.els).forEach(el => {
    const t = String(el.p?.text ?? '');
    if (el.kind !== 'text' && el.kind !== 'input') return;
    if (!/\p{L}/u.test(t)) return;   // "+", "100%": nada para reescrever
    itens.push({id: el.id, tela: S.id, tipo: el.kind === 'input' ? 'campo' : TIPO_TEXTO[el.tag] || 'p', original: t,
      arquivo: S.name, secao: '', rico: !!el.p.html, traducoes: {pt: '', en: ''}, revisado: false});
  }));
  const avisos = [];
  const ricos = itens.filter(i => i.rico).length;
  if (ricos) avisos.push(`${ricos} texto(s) têm negrito, cor ou outra formatação só em parte das letras: se forem reescritos aqui, voltam ao estúdio sem essa formatação.`);
  return {versao: 1, fonte: 'estudio', projeto: project.name, idiomas: ['pt', 'en'], itens, avisos};
}

function abrirTextos(){
  // já aberta: só manda os textos de agora (reabrir com o mesmo endereço não recarrega a página)
  if (janelaTextos && !janelaTextos.closed) { janelaTextos.postMessage({tipo: 'textos:projeto', proj: textosDoProjeto()}, '*'); janelaTextos.focus(); return; }
  janelaTextos = window.open('../texto/index.html', 'importella-textos');
  if (!janelaTextos) toast('O navegador bloqueou a janela do modo Textos: permita pop-ups para este arquivo.');
}

// Troca os textos do idioma escolhido nos elementos (por id). Devolve quantos trocou e quantos não achou mais.
function aplicarTextos(idioma, itens){
  const porId = new Map(project.screens.flatMap(S => comPecas(S.els).map(e => [e.id, e])));
  let trocados = 0, sumiram = 0;
  for (const i of itens || []) {
    const novo = String(i.traducoes?.[idioma] ?? '').trim(); if (!novo || novo === i.original) continue;
    const el = porId.get(i.id); if (!el) { sumiram++; continue; }
    if (el.p.text === novo) continue;
    el.p.text = novo; delete el.p.html; trocados++;
  }
  if (trocados) { commit(); render(); }
  toast(`Modo Textos: ${trocados} texto(s) trocado(s)` + (sumiram ? `; ${sumiram} não existem mais nas telas` : '') + (trocados ? ' (Ctrl+Z desfaz)' : ''));
  return {trocados, sumiram};
}

window.addEventListener('message', e => {
  if (!janelaTextos || e.source !== janelaTextos) return;   // só a janela que este estúdio abriu
  const m = e.data || {};
  if (m.tipo === 'textos:pronto') janelaTextos.postMessage({tipo: 'textos:projeto', proj: textosDoProjeto()}, '*');
  if (m.tipo === 'textos:aplicar') janelaTextos.postMessage({tipo: 'textos:aplicado', ...aplicarTextos(m.idioma, m.itens)}, '*');
});
