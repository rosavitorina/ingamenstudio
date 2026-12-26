/* =====================================================================
   ESTILO PADRÃO: guarda o visual de um texto ou de uma forma, aplica em todos os
   que já existem e faz os próximos nascerem assim. Fica em project.styles.
   Texto = texto solto (sem fundo); forma = elementos da aba Formas.
   ===================================================================== */
const ESTILOS = {
  text: {nome: 'texto', grupos: [
    ['fonte', 'Fonte', ['font']], ['cor', 'Cor', ['color']], ['tamanho', 'Tamanho', ['size']], ['peso', 'Peso', ['weight']],
    ['espaco', 'Altura da linha e espaçamento', ['lh', 'ls']], ['alinh', 'Alinhamento', ['align', 'valign']],
    ['var', 'Itálico, maiúsculas, sublinhado', ['italic', 'upper', 'underline']], ['contorno', 'Contorno das letras', ['strokeW', 'strokeC', 'vazado']], ['sombra', 'Sombra', ['shadow']], ['opac', 'Opacidade', ['opacity']]],
    padrao: ['fonte', 'cor']},
  shape: {nome: 'forma', grupos: [
    ['fill', 'Preenchimento', ['fill']], ['borda', 'Borda', ['borderW', 'borderS', 'borderC']], ['cantos', 'Cantos', ['radius']],
    ['sombra', 'Sombra', ['shadow']], ['efeitos', 'Opacidade e vidro', ['opacity', 'glass']]],
    padrao: ['fill', 'borda', 'cantos', 'sombra']},
};
const categoriaDe = el => el.kind === 'shape' ? 'shape' : el.kind === 'text' ? 'text' : null;
// quem recebe o padrão: textos soltos e formas (botões, cards e outros componentes têm visual próprio)
const recebePadrao = (el, cat) => categoriaDe(el) === cat && (cat === 'shape' ? el.p.shape !== 'line' : el.p.fill.type === 'none');

function estiloDe(el, grupos){
  const cat = categoriaDe(el), props = {};
  ESTILOS[cat].grupos.filter(g => grupos.includes(g[0])).forEach(g => g[2].forEach(k => { if (el.p[k] !== undefined) props[k] = clone(el.p[k]); }));
  return props;
}
const aplicarEstilo = (el, props) => Object.entries(props).forEach(([k, v]) => { if (!propTrancada(el, k)) el.p[k] = clone(v); });   // seção trancada não muda
// chamado quando um elemento novo nasce da paleta
function estiloNovo(el){
  const cat = categoriaDe(el), st = cat && project.styles?.[cat];
  if (st && recebePadrao(el, cat)) aplicarEstilo(el, st.props);
}

function definirPadrao(){
  const el = selEls()[0], cat = el && categoriaDe(el); if (!cat) return;
  const grupos = [...document.querySelectorAll('#right input[data-eg]:checked')].map(i => i.dataset.eg);
  if (!grupos.length) return toast('Marque pelo menos uma característica para guardar.');
  (project.styles ||= {})[cat] = {grupos, props: estiloDe(el, grupos)};
  return cat;
}
function aplicarPadrao(escopo){
  const cat = definirPadrao(); if (!cat) return;
  const telas = escopo === 'projeto' ? project.screens : [scr()], props = project.styles[cat].props;
  let n = 0; telas.forEach(s => s.els.forEach(e => { if (recebePadrao(e, cat)) { aplicarEstilo(e, props); n++; } }));
  commit(); render(); toast(`Padrão de ${ESTILOS[cat].nome} aplicado em ${n} elemento(s). Os próximos também nascem assim.`);
}
function usarComoPadrao(){ const cat = definirPadrao(); if (!cat) return; commit(); renderInspector(); toast(`Os próximos elementos de ${ESTILOS[cat].nome} nascem com esse padrão.`); }
function limparPadrao(){
  const el = selEls()[0], cat = el && categoriaDe(el); if (!cat || !project.styles?.[cat]) return;
  delete project.styles[cat]; commit(); renderInspector(); toast(`Padrão de ${ESTILOS[cat].nome} removido.`);
}

function estiloSection(el){
  const cat = categoriaDe(el); if (!cat) return '';
  const E = ESTILOS[cat], st = project.styles?.[cat], marcados = st ? st.grupos : E.padrao;
  const chks = E.grupos.map(([id, rot]) => `<label class="f chk"><input type="checkbox" data-eg="${id}"${marcados.includes(id) ? ' checked' : ''}><span>${rot}</span></label>`).join('');
  const b = `<p class="hint">Marque o que faz parte do padrão de ${E.nome}. Ele é copiado <b>deste elemento</b>.</p>${chks}` +
    `<div class="row full"><button class="pri" data-act="estdef">Usar como padrão dos novos</button></div>` +
    `<div class="row full"><button data-act="esttela">Aplicar a todos da tela</button><button data-act="estproj">Aplicar a todos do projeto</button></div>` +
    (st ? `<div class="row full"><button data-act="estlimpa">Remover padrão de ${E.nome}</button></div>` : '') +
    `<p class="hint">${st ? `✓ Padrão de ${E.nome} ativo: os novos já nascem assim. ` : 'Sem padrão definido. '}Vale para ${cat === 'text' ? 'textos soltos (sem fundo)' : 'formas da aba Formas'}; botões, cards e outros componentes mantêm o visual deles.</p>`;
  return F.sec('Estilo padrão de ' + E.nome + (st ? ' ✓' : ''), b, false);
}
