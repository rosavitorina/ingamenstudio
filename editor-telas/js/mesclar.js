/* =====================================================================
   ESPELHAR, MESCLAR CAMADAS E "MINHAS FORMAS"
   - Espelhar: p.flipX / p.flipY (vira scale(-1) no CSS, no canvas e no export).
   - Mesclar: vários elementos viram UM só (kind 'merge'); as peças ficam em el.parts, com
     posição relativa à caixa. Redimensionar escala tudo junto; "Separar" devolve as peças.
   - Minhas formas: guarda um elemento no projeto para reusar (aba Formas).
   ===================================================================== */

// Espelhar na tela: o visual vira como num espelho (por isso a rotação troca de sinal).
// Com vários elementos, a seleção inteira espelha em volta do centro dela.
function espelhar(eixo){
  const list = selEls().filter(e => !e.locked); if (!list.length) return toast(sel.length ? 'Os elementos trancados não se movem. Destranque no cadeado.' : 'Selecione o que quer espelhar.');
  const H = eixo === 'h', b = list.length > 1 ? bbox(list.map(caixaGirada)) : null;
  list.forEach(el => {
    const k = H ? 'flipX' : 'flipY';
    if (el.p[k]) delete el.p[k]; else el.p[k] = true;
    if (el.p.rot) el.p.rot = -el.p.rot;
    if (b) { if (H) el.x = Math.round(2 * b.x + b.w - el.x - el.w); else el.y = Math.round(2 * b.y + b.h - el.y - el.h); }
  });
  commit(); render();
}

// Todos os elementos de uma tela, inclusive as peças de elementos mesclados (para fontes e export)
const comPecas = els => els.flatMap(e => e.kind === 'merge' && Array.isArray(e.parts) ? [e, ...comPecas(e.parts)] : [e]);

// Conteúdo de um elemento mesclado: as peças desenhadas no tamanho original e escaladas para a caixa atual
function conteudoMesclado(el){
  const pw = el.pw || el.w, ph = el.ph || el.h;
  return `<div style="position: absolute; left: 0; top: 0; width: ${R(pw)}px; height: ${R(ph)}px; transform: scale(${R(el.w / pw * 1e4) / 1e4}, ${R(el.h / ph * 1e4) / 1e4}); transform-origin: 0 0">` +
    (el.parts || []).filter(c => !c.hidden).map(c => `<div${c.kind === 'svg' ? ' class="contido"' : ''} style="${esc(['position: absolute', ...elDecl(c)].join('; '))}">${content(c)}</div>`).join('') + '</div>';
}

function mesclar(){
  const S = scr(), list = S.els.filter(e => sel.includes(e.id) && !e.hidden);
  if (list.length < 2) return toast('Selecione 2 ou mais elementos para mesclar.');
  const b = bbox(list.map(caixaGirada)), x = Math.floor(b.x), y = Math.floor(b.y), w = Math.ceil(b.x + b.w) - x, h = Math.ceil(b.y + b.h) - y;
  const parts = list.map(e => { const c = clone(e); c.x -= x; c.y -= y; delete c.group; c.locked = false; return c; });
  const el = {id: uid(), name: uniqueName('Mesclado'), kind: 'merge', tag: 'div', x, y, w, h, pw: w, ph: h, hidden: false, locked: false, p: mergeP({}), parts};
  // vínculo: só o mesclado navega (a exportação olha o nível de cima); se todas as peças iam à mesma tela, ele vai também
  const vis = parts.filter(c => !c.hidden), l = vis[0]?.p.link;
  if (l && vis.every(c => c.p.link === l)) { el.p.link = l; if (vis.some(c => c.p.linkManual)) el.p.linkManual = true; }
  const i = S.els.indexOf(list.at(-1));   // fica na altura da peça mais à frente
  S.els.splice(i + 1, 0, el); S.els = S.els.filter(e => !list.includes(e));
  sel = [el.id]; commit(); render(); toast(`${list.length} camadas mescladas em uma. “Separar” devolve as peças.`);
}

// O elemento logo atrás do selecionado que encosta nele (pula ocultos e o próprio grupo)
function deBaixo(el){
  const S = scr(), r = visRect(el);
  for (let j = S.els.indexOf(el) - 1; j >= 0; j--) {
    const e = S.els[j]; if (e.hidden || (el.group && e.group === el.group)) continue;
    const q = visRect(e); if (q.x < r.x + r.w && q.x + q.w > r.x && q.y < r.y + r.h && q.y + q.h > r.y) return e;
  }
  return null;
}
// Um clique no texto que está sobre o balão: junta os dois sem precisar selecionar o balão por baixo
function mesclarComBaixo(){
  const el = selEls().length === 1 ? selEls()[0] : null, b = el && deBaixo(el);
  if (!b) return toast(el ? 'Não há nada logo atrás deste elemento para mesclar.' : 'Selecione um elemento só.');
  sel = [b.id, el.id]; mesclar();
}

// Devolve as peças, já com o tamanho, o espelho e a rotação que o mesclado tinha
function separar(){
  const S = scr(), el = selEls()[0]; if (!el || el.kind !== 'merge') return;
  const kids = clone(el.parts || []).map(c => { c.id = uid(); c.x += el.x; c.y += el.y; c.name = uniqueName(c.name); return c; });
  if (!kids.length) return;
  aplicarEscala(fotoDe(kids), {x: el.x, y: el.y, w: el.pw || el.w, h: el.ph || el.h}, {x: el.x, y: el.y, w: el.w, h: el.h});
  const c = centro(el);
  kids.forEach(k => {
    if (el.p.flipX) { k.x = Math.round(2 * c.x - k.x - k.w); k.p.flipX = !k.p.flipX || undefined; k.p.rot = -(k.p.rot || 0); }
    if (el.p.flipY) { k.y = Math.round(2 * c.y - k.y - k.h); k.p.flipY = !k.p.flipY || undefined; k.p.rot = -(k.p.rot || 0); }
    if (el.p.opacity < 1) k.p.opacity = R(k.p.opacity * el.p.opacity);
  });
  if (el.p.rot) aplicarGiro(fotoDe(kids), c, el.p.rot);
  kids.forEach(k => { if (k.p.flipX === undefined) delete k.p.flipX; if (k.p.flipY === undefined) delete k.p.flipY; });
  S.els.splice(S.els.indexOf(el), 1, ...kids);
  sel = kids.map(k => k.id); commit(); render(); toast(`${kids.length} peças separadas`);
}

/* ---------- Minhas formas (ficam no projeto) ---------- */
// Link cru da página importada (js/vinculos.js) só vale na tela de onde veio; fora dela, ligarLinks o resolveria errado
const semLinkDeOrigem = el => comPecas([el]).forEach(e => { if (e.p) { delete e.p.href; delete e.p.linkSem; } });
function salvarForma(){
  const el = selEls()[0]; if (!el) return;
  const n = prompt('Nome da forma em “Minhas formas”:', el.name); if (n === null) return;
  const c = clone(el); delete c.id; delete c.group; c.locked = false; c.name = n.trim() || el.name;
  semLinkDeOrigem(c);   // a forma vai para qualquer tela: o link da página de onde saiu não vale lá
  (project.minhas ||= []).push(c); commit(); renderMinhas(); toast(`“${c.name}” guardada na aba Formas → Minhas formas`);
}
function addMinha(i, x, y){
  const m = project.minhas?.[i]; if (!m) return;
  const el = clone(m); el.id = uid(); el.name = uniqueName(m.name); semLinkDeOrigem(el); el.x = Math.round(x - el.w / 2); el.y = Math.round(y - el.h / 2);
  scr().els.push(el); sel = [el.id]; commit(); render();
}
function renderMinhas(){
  const box = $('#minhas'); if (!box) return;
  const l = project.minhas || [];
  box.innerHTML = '<h4>Minhas formas</h4>' + (l.length ? `<div class="tiles t3">${l.map((m, i) => {
    const k = Math.min(34 / m.w, 34 / m.h);
    const mini = `<div class="sw mini"><div style="position:absolute;left:${R((34 - m.w * k) / 2)}px;top:${R((34 - m.h * k) / 2)}px;width:${+m.w || 1}px;height:${+m.h || 1}px;transform:scale(${R(k * 1e4) / 1e4});transform-origin:0 0">` +
      `<div style="${esc(['position: absolute', ...elDecl({...m, x: 0, y: 0})].join('; '))}">${content(m)}</div></div></div>`;
    return `<div class="tile minha" draggable="true" data-key="minha:${i}" title="${esc(m.name)}">${mini}<span class="mn">${esc(m.name)}</span><button class="mdel" data-minhadel="${i}" title="Tirar de Minhas formas">✕</button></div>`;
  }).join('')}</div>` : '<p class="hint">Selecione um elemento (ou mescle vários) e use “Salvar em Minhas formas” no Inspetor para reusar aqui.</p>');
}
function tirarMinha(i){ if (!project.minhas?.[i] || !confirm(`Tirar “${project.minhas[i].name}” de Minhas formas?`)) return; project.minhas.splice(i, 1); commit(); renderMinhas(); }

function mesclarSection(el){
  if (el.kind !== 'merge') return '';
  return F.sec('Camadas mescladas', `<p class="hint">${(el.parts || []).length} peças viraram um elemento só: move, escala, gira, espelha e recorta junto.</p>` +
    '<div class="row full"><button data-act="separar">Separar as peças</button></div>');
}
