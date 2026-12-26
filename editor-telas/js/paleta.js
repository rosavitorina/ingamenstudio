/* =====================================================================
   PALETA (componentes, formas, ícones)
   ===================================================================== */
function buildPalette(){
  $('#pane-comp').innerHTML = '<div id="imgsRepo"></div>' + Object.entries(COMPS).map(([g, list]) =>
    `<h4>${g}</h4><div class="tiles">${list.map(c => `<div class="tile" draggable="true" data-key="c:${c.id}">${esc(c.label)}</div>`).join('')}</div>`).join('');
  $('#pane-shape').innerHTML = '<h4>Formas</h4><div class="tiles t3">' + Object.entries(SHAPES).map(([k, l]) => {
    const p = mergeP({shape:k, points: k === 'star' ? 5 : 6, inner:.45, blob:'60% 40% 30% 70% / 60% 30% 70% 40%'});
    const r = k === 'ellipse' ? '50%' : k === 'blob' ? p.blob : k === 'rounded' ? '9px' : k === 'line' ? '9px' : '0';
    return `<div class="tile" draggable="true" data-key="shape:${k}"><div class="sw" style="background:linear-gradient(135deg,#741b2f,#e8799a);border-radius:${r};clip-path:${clipFor(p) || 'none'};${k === 'line' ? 'height:5px;margin:14px 0' : ''}"></div>${l.replace('/', '/<wbr>')}</div>`;
  }).join('') + '</div><p class="hint" style="margin-top:10px">Estrela e polígono têm nº de pontas no Inspetor. Blob tem botão “gerar novo”.</p><div id="objetos"></div><div id="minhas"></div>';
  drawIcons('');
  $('#pane-emoji').innerHTML = `<div class="emo-add"><input id="emoIn" placeholder="Cole ou digite (Win + .)"><button data-act="emoadd">Adicionar</button></div>
    <p class="hint" style="margin:0 0 8px">Win + . abre os emojis do Windows; também funciona dentro de qualquer texto.</p>` +
    Object.entries(EMOJIS).map(([g, s]) => `<h4>${g}</h4><div class="tiles emo">${s.split(' ').map(e => `<div class="tile" draggable="true" data-key="emoji:${e}">${e}</div>`).join('')}</div>`).join('');
}
const EMOJIS = {
  'Carinhas': '😀 😃 😄 😁 😆 😅 😂 🤣 😊 😇 🙂 😉 😍 🥰 😘 😋 😛 😜 🤪 😎 🤩 🥳 😏 😌 😴 🤔 🤗 🤭 😶 🙄 😬 😮 😱 😭 😢 😤 😡 🤯 🥺 😳 🤠 😈 👻 💀 🤖 👽 💩',
  'Gestos': '👍 👎 👌 ✌️ 🤞 🤟 🤘 👏 🙌 🙏 💪 👋 🤙 ☝️ 👉 👈 👆 👇 ✋ 🫶',
  'Corações': '❤️ 🧡 💛 💚 💙 💜 🖤 🤍 🤎 💖 💗 💓 💞 💕 💘 💝 💔 ❣️ 💋',
  'Natureza': '🌸 🌺 🌻 🌹 🌷 🌼 💐 🍀 🌿 🌱 🌵 🌴 🍁 🍄 🌈 ☀️ 🌙 ⭐ 🌟 ✨ ⚡ 🔥 💧 🌊 ☁️ ❄️ 🌍',
  'Bichos': '🐶 🐱 🐰 🦊 🐻 🐼 🐨 🐯 🦁 🐮 🐷 🐸 🐵 🐔 🐧 🐦 🦋 🐝 🐞 🐢 🐙 🦄 🐳 🐬 🐟',
  'Comida': '🍓 🍒 🍑 🍉 🍋 🍌 🍍 🥑 🍕 🍔 🍟 🌮 🍣 🍩 🍪 🎂 🍰 🧁 🍫 🍬 🍭 🍦 ☕ 🧋 🍷 🍹',
  'Objetos': '🎀 🎁 🎈 🎉 🎊 👑 💎 💍 👗 👠 👜 🕶️ 💄 📷 🎧 🎵 🎶 🎨 📚 ✏️ 📌 📍 💡 🔔 🛒 💰 📱 💻 ⏰ 🔑 🏠 🚀 ✈️ 🚗',
  'Símbolos': '✅ ❌ ⭕ ❗ ❓ 💯 ➕ ➖ ➡️ ⬅️ ⬆️ ⬇️ 🔴 🟠 🟡 🟢 🔵 🟣 ⚫ ⚪ 🔶 🔷 ♻️ ⚠️ 🆕 🆗 💬 💭 ♾️ 🏳️‍🌈',
};
// Busca de ícones pelo nome em inglês ou pelas palavras em português (js/icones.js), sem ligar para acentos
const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function drawIcons(q){
  const b = semAcento(q.trim());
  const nomes = Object.keys(ICONS).filter(n => semAcento(n + ' ' + (ICONES_PT[n] || '')).includes(b));
  $('#iconTiles').innerHTML = nomes.length ? nomes.map(n => `<div class="tile" draggable="true" data-key="icon:${n}" title="${esc((ICONES_PT[n] || n).split(' ')[0])} (${n})">${svgIcon(n, '')}</div>`).join('')
    : `<p class="hint" style="grid-column:1/-1">Nenhum ícone para “${esc(q)}”. Tente outra palavra (em português ou inglês).</p>`;
}
$('#iconSearch').oninput = e => drawIcons(e.target.value);
$('#tabs').onclick = e => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('on', x === b));
  document.querySelectorAll('.pane').forEach(x => x.classList.toggle('on', x.id === 'pane-' + b.dataset.tab));
  if (b.dataset.tab === 'layers' && camadasSujas) renderLayers();
};
// Arrastar da paleta / clique adiciona no centro
$('#left').addEventListener('dragstart', e => { const t = e.target.closest('.tile'); if (t) e.dataTransfer.setData('text/plain', t.dataset.key); });
$('#left').addEventListener('click', e => {
  const d = e.target.closest('[data-minhadel]'); if (d) return tirarMinha(+d.dataset.minhadel);
  const r = e.target.closest('[data-repoimgdel]'); if (r) return tirarImagemRepo(+r.dataset.repoimgdel);
  const t = e.target.closest('.tile'); if (t) { const S = scr(); addAt(t.dataset.key, S.w / 2, S.h / 2); }
});
vp.addEventListener('dragover', e => e.preventDefault());
vp.addEventListener('drop', e => {
  e.preventDefault(); const key = e.dataTransfer.getData('text/plain');
  if (!key && e.dataTransfer.files.length) { const p = pt(e); return soltarArquivos(e.dataTransfer.files, p.x, p.y); }   // PNG/JPG do computador
  if (/^(c|shape|icon|emoji|minha|repoimg|objeto):/.test(key)) { const p = pt(e); addAt(key, p.x, p.y); }
});
