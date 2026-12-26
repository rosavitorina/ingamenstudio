/* =====================================================================
   TEXTO COM FORMATAÇÃO EM PARTES: negrito, itálico, sublinhado, riscado e cor
   só nas letras selecionadas (duplo clique no texto, selecione e use a barrinha
   ou Ctrl+B / Ctrl+I / Ctrl+U). Fica em p.html, sempre limpo por limparRico():
   só <b> <i> <u> <s> e <span style="color">; p.text guarda o texto puro.
   ===================================================================== */
const RICO_TAGS = {B: 'b', STRONG: 'b', I: 'i', EM: 'i', U: 'u', S: 's', STRIKE: 's', DEL: 's'};
const corValida = c => /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.]+%?\s*,\s*[\d.]+%?\s*,\s*[\d.]+%?\s*(,\s*[\d.]+\s*)?\))$/i.test(c) ? c : '';
const cacheRico = new Map();
function limparRico(html){
  html = String(html ?? ''); if (cacheRico.has(html)) return cacheRico.get(html);
  const tpl = document.createElement('template'); tpl.innerHTML = html; let out = '';
  (function walk(n){
    for (const c of n.childNodes) {
      if (c.nodeType === 3) { out += esc(c.textContent); continue; }
      if (c.nodeType !== 1 || ['SCRIPT', 'STYLE', 'TEMPLATE', 'TEXTAREA'].includes(c.tagName)) continue;
      if (c.tagName === 'BR') { out += '\n'; continue; }
      if (c.tagName === 'DIV' || c.tagName === 'P') { if (out && !out.endsWith('\n')) out += '\n'; walk(c); continue; }   // Enter no editor
      const st = c.style || {}, tags = [];
      if (RICO_TAGS[c.tagName]) tags.push(RICO_TAGS[c.tagName]);
      if (st.fontWeight === 'bold' || +st.fontWeight >= 600) tags.push('b');
      if (st.fontStyle === 'italic') tags.push('i');
      const deco = (st.textDecorationLine || st.textDecoration || '');
      if (/underline/.test(deco)) tags.push('u');
      if (/line-through/.test(deco)) tags.push('s');
      const cor = corValida(String(st.color || c.getAttribute('color') || '').trim()), css = [];
      if (cor) css.push(`color: ${cor}`);
      // tirar o negrito/itálico de um trecho quando o texto todo já é negrito/itálico
      if (st.fontWeight === 'normal' || (+st.fontWeight && +st.fontWeight < 600)) css.push('font-weight: 400');
      if (st.fontStyle === 'normal') css.push('font-style: normal');
      let abre = [...new Set(tags)].map(t => `<${t}>`).join(''), fecha = [...new Set(tags)].reverse().map(t => `</${t}>`).join('');
      if (css.length) { abre += `<span style="${css.join('; ')}">`; fecha = '</span>' + fecha; }
      out += abre; walk(c); out += fecha;
    }
  })(tpl.content);
  out = out.replace(/\n+$/, '').replace(/<(b|i|u|s)><\/\1>/g, '').replace(/<span style="[^"]*"><\/span>/g, '');
  if (cacheRico.size > 500) cacheRico.clear();
  cacheRico.set(html, out); return out;
}
const temFormatacao = html => /<(b|i|u|s|span)[ >]/.test(html);
const textoDoRico = html => { const t = document.createElement('template'); t.innerHTML = html; return t.content.textContent; };

/* ---------- edição no canvas, com a barrinha de formatação ---------- */
let rtEd = null;   // {el, t, faixa}
function barraRico(){
  let b = $('#rtbar'); if (b) return b;
  b = document.createElement('div'); b.id = 'rtbar';
  b.innerHTML = '<button data-rt="bold" title="Negrito (Ctrl+B)"><b>N</b></button><button data-rt="italic" title="Itálico (Ctrl+I)"><i>I</i></button>' +
    '<button data-rt="underline" title="Sublinhado (Ctrl+U)"><u>S</u></button><button data-rt="strikeThrough" title="Riscado"><s>R</s></button>' +
    '<label title="Cor das letras selecionadas"><input type="color" id="rtCor" value="#741b2f"></label><button data-rt="removeFormat" title="Tirar a formatação do trecho">Limpar</button>';
  document.body.appendChild(b);
  b.addEventListener('mousedown', e => { guardarFaixa(); if (e.target.closest('button')) e.preventDefault(); });   // não tira a seleção do texto
  b.addEventListener('click', e => {
    const k = e.target.closest('[data-rt]'); if (!k || !rtEd) return;
    document.execCommand('styleWithCSS', false, false); document.execCommand(k.dataset.rt);
    if (k.dataset.rt === 'removeFormat') document.execCommand('unlink');
    guardarFaixa();
  });
  const cor = b.querySelector('#rtCor');
  const pintar = () => { if (!rtEd) return; voltarFaixa(); document.execCommand('styleWithCSS', false, true); document.execCommand('foreColor', false, cor.value); guardarFaixa(); };
  cor.addEventListener('input', pintar); cor.addEventListener('change', pintar);
  return b;
}
function guardarFaixa(){ const s = getSelection(); if (rtEd && s.rangeCount && rtEd.t.contains(s.anchorNode)) rtEd.faixa = s.getRangeAt(0).cloneRange(); }
function voltarFaixa(){ if (!rtEd) return; rtEd.t.focus(); if (rtEd.faixa) { const s = getSelection(); s.removeAllRanges(); s.addRange(rtEd.faixa); } }

function editarTexto(node, el){
  const t = node.querySelector('.t'); if (!t) return;
  t.contentEditable = 'true'; t.focus(); rtEd = {el, t, faixa: null};
  const r = document.createRange(); r.selectNodeContents(t); getSelection().removeAllRanges(); getSelection().addRange(r);
  const b = barraRico(), q = node.getBoundingClientRect();
  b.style.left = Math.max(8, Math.min(innerWidth - 330, q.left)) + 'px'; b.style.top = Math.max(56, q.top - 44) + 'px'; b.classList.add('on');
  t.onkeydown = ev => { if (ev.key === 'Escape') t.blur(); };
  t.onkeyup = t.onmouseup = guardarFaixa;
  t.oninput = () => { caberTexto(el); drawOverlay(); };   // a caixa acompanha enquanto digita
  t.onblur = ev => { if (ev.relatedTarget?.closest?.('#rtbar')) return; terminarTexto(); };
}
// clicou fora do texto e da barrinha (ex.: depois de escolher a cor, o foco está no seletor): termina a edição
document.addEventListener('pointerdown', e => { if (rtEd && !rtEd.t.contains(e.target) && !e.target.closest('#rtbar')) terminarTexto(); }, true);
function terminarTexto(){
  if (!rtEd) return; const {el, t} = rtEd; rtEd = null;
  $('#rtbar')?.classList.remove('on');
  const html = limparRico(t.innerHTML);
  if (temFormatacao(html)) { el.p.html = html; el.p.text = textoDoRico(html); }
  else { delete el.p.html; el.p.text = textoDoRico(html); }
  t.oninput = null; t.contentEditable = 'false'; caberTexto(el); commit(); render();
}
