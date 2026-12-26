/* =====================================================================
   CAMADAS E TELAS
   ===================================================================== */
/* A lista só é montada com a aba Camadas aberta (numa tela importada são centenas de linhas com 4 ícones cada);
   trocar só a seleção acende a linha certa em vez de remontar tudo. */
let camadasSujas = true;
const camadasVisiveis = () => $('#pane-layers').classList.contains('on');
function marcarCamadas(){
  if (camadasSujas) return renderLayers();
  $('#pane-layers').querySelectorAll('.layer').forEach(r => r.classList.toggle('on', sel.includes(r.dataset.lid)));
}
function renderLayers(){
  if (!camadasVisiveis()) { camadasSujas = true; return; }
  camadasSujas = false;
  const S = scr();
  $('#pane-layers').innerHTML = (S.els.length ? '' : '<p class="hint">Nenhum elemento ainda.</p>') + [...S.els].reverse().map(el =>
    `<div class="layer${sel.includes(el.id) ? ' on' : ''}" draggable="true" data-lid="${esc(el.id)}">
      <span class="ln${el.hidden ? ' dim' : ''}" title="Duplo clique para renomear">${el.group ? '▣ ' : ''}${esc(el.name)}</span>
      <button data-la="up" title="Subir" aria-label="Subir">${svgIcon('chevron-up')}</button><button data-la="down" title="Descer" aria-label="Descer">${svgIcon('chevron-down')}</button>
      <button data-la="hide" title="Ocultar" aria-label="Ocultar">${svgIcon(el.hidden ? 'eye-off' : 'eye')}</button>
      <button data-la="lock" title="Bloquear" aria-label="Bloquear">${svgIcon(el.locked ? 'lock' : 'unlock')}</button></div>`).join('');
}
const LP = $('#pane-layers');
LP.onclick = e => {
  const row = e.target.closest('[data-lid]'); if (!row) return;
  const S = scr(), el = byId(row.dataset.lid), b = e.target.closest('[data-la]');
  // Duplo clique: o 1º clique já redesenhou a lista, então o evento dblclick se perderia; usamos e.detail.
  if (!b && e.detail >= 2 && e.target.closest('.ln')) { const n = prompt('Nome da camada:', el.name); if (n) { el.name = n.trim(); commit(); render(); } return; }
  if (!b) { sel = e.shiftKey ? [...new Set([...sel, el.id])] : [el.id]; afterSel(); return; }
  const i = S.els.indexOf(el);
  if (b.dataset.la === 'up' && i < S.els.length - 1) [S.els[i], S.els[i + 1]] = [S.els[i + 1], S.els[i]];
  if (b.dataset.la === 'down' && i > 0) [S.els[i], S.els[i - 1]] = [S.els[i - 1], S.els[i]];
  if (b.dataset.la === 'hide') el.hidden = !el.hidden;
  if (b.dataset.la === 'lock') el.locked = !el.locked;
  commit(); render();
};
let dragLayer = null;
LP.ondragstart = e => { const r = e.target.closest('[data-lid]'); dragLayer = r?.dataset.lid; e.dataTransfer.setData('text/plain', 'layer'); };
LP.ondragover = e => { const r = e.target.closest('[data-lid]'); if (!dragLayer || !r) return; e.preventDefault(); LP.querySelectorAll('.drop').forEach(x => x.classList.remove('drop')); r.classList.add('drop'); };
LP.ondrop = e => {
  e.preventDefault(); const r = e.target.closest('[data-lid]'); if (!dragLayer || !r || r.dataset.lid === dragLayer) return (dragLayer = null);
  const S = scr(), moving = byId(dragLayer); S.els.splice(S.els.indexOf(moving), 1);
  // lista exibida é invertida: soltar "acima" de uma linha = ficar logo à frente dela
  S.els.splice(S.els.indexOf(byId(r.dataset.lid)) + 1, 0, moving);
  dragLayer = null; commit(); render();
};

// Telas marcadas (caixinha de cada tela) para excluir várias de uma vez
const marcadas = new Set();
function renderScreens(){
  [...marcadas].forEach(id => project.screens.some(s => s.id === id) || marcadas.delete(id));
  const n = marcadas.size, todas = n === project.screens.length;
  $('#pane-screens').innerHTML = `<div class="marcabar"><label title="Marcar ou desmarcar todas as telas"><input type="checkbox" id="marcarTodas"${todas ? ' checked' : ''}> Marcar todas</label>` +
    (n ? `<button data-sa="delmarc" class="perigo">Excluir ${todas ? `as ${n} (todas)` : n === 1 ? '1 marcada' : `${n} marcadas`}</button>` : '') + '</div>' +
    project.screens.map(s =>
    `<div class="scr${s.id === cur ? ' on' : ''}" data-sid="${esc(s.id)}"><input type="checkbox" class="marca" data-marca="${esc(s.id)}"${marcadas.has(s.id) ? ' checked' : ''} title="Marcar para excluir junto com outras"><div class="n">${esc(s.name)}<br><small>${s.w}×${s.h} · ${s.els.length} elementos</small></div>
     <button data-sa="dup" title="Duplicar">⧉</button><button data-sa="del" title="Excluir">✕</button></div>`).join('') +
    `<h4>Nova tela</h4><select id="newDev">${DEVICES.map((d, i) => `<option value="${i}">${d[0]}</option>`).join('')}</select>
     <button class="pri" data-sa="new" style="width:100%;margin-top:6px">+ Adicionar tela</button>
     <h4>Templates</h4><button data-sa="tpl-login" style="width:100%;margin-bottom:6px">Login mobile</button>
     <button data-sa="tpl-landing" style="width:100%">Landing page desktop</button>
     <p class="hint" style="margin-top:10px">Duplo clique numa tela para renomear.</p>`;
}
$('#pane-screens').onclick = e => {
  const b = e.target.closest('[data-sa]'), row = e.target.closest('[data-sid]');
  if (e.target.id === 'marcarTodas') { if (e.target.checked) project.screens.forEach(s => marcadas.add(s.id)); else marcadas.clear(); return renderScreens(); }
  if (e.target.dataset.marca) { e.target.checked ? marcadas.add(e.target.dataset.marca) : marcadas.delete(e.target.dataset.marca); return renderScreens(); }
  if (b?.dataset.sa === 'delmarc') return excluirMarcadas();
  if (b?.dataset.sa === 'new') { const d = DEVICES[+$('#newDev').value]; const s = newScreen('Tela ' + (project.screens.length + 1), d[1], d[2]); project.screens.push(s); go(s.id); commit(); return; }
  if (b?.dataset.sa === 'tpl-login') { const s = tplLogin(); project.screens.push(s); go(s.id); commit(); return; }
  if (b?.dataset.sa === 'tpl-landing') { const s = tplLanding(); project.screens.push(s); go(s.id); commit(); return; }
  if (!row) return;
  const s = project.screens.find(x => x.id === row.dataset.sid);
  // Duplo clique para renomear (e.detail: o 1º clique já redesenhou a lista e o dblclick se perderia)
  if (!b && e.detail >= 2) { const n = prompt('Nome da tela:', s.name); if (n) { s.name = n.trim(); commit(); render(); } return; }
  if (b?.dataset.sa === 'dup') { const c = clone(s); delete c.origem; c.id = uid(); c.name += ' (cópia)';   // a cópia não é a página: fica fora dos vínculos automáticos
     c.els.forEach(el => el.id = uid()); project.screens.splice(project.screens.indexOf(s) + 1, 0, c); go(c.id); commit(); return; }
  if (b?.dataset.sa === 'del') {
    if (project.screens.length === 1) return toast('O projeto precisa ter pelo menos uma tela.');
    if (!confirm(`Excluir a tela "${s.name}"?`)) return;
    project.screens.splice(project.screens.indexOf(s), 1); go(project.screens[0].id); commit(); return;
  }
  go(s.id);
};
// Exclui as telas marcadas; se forem todas, fica uma tela em branco do tamanho da primeira (Ctrl+Z desfaz)
function excluirMarcadas(){
  const alvo = project.screens.filter(s => marcadas.has(s.id)); if (!alvo.length) return;
  const todas = alvo.length === project.screens.length;
  const lista = alvo.slice(0, 12).map(s => '• ' + s.name).join('\n') + (alvo.length > 12 ? '\n…' : '');
  if (!confirm(todas ? `Excluir todas as ${alvo.length} telas? Fica uma tela em branco no lugar.` : `Excluir ${alvo.length} tela(s)?\n\n${lista}`)) return;
  const base = project.screens[0];
  project.screens = project.screens.filter(s => !marcadas.has(s.id));
  if (!project.screens.length) project.screens.push(newScreen('Tela 1', base.w, base.h));
  marcadas.clear();
  go(project.screens.some(s => s.id === cur) ? cur : project.screens[0].id); commit();
  toast(`${alvo.length} tela(s) excluída(s). Ctrl+Z desfaz.`);
}
function go(id){ cur = id; sel = []; render(); fitZoom(); }
