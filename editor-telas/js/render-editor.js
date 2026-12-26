/* =====================================================================
   RENDERIZAÇÃO DO EDITOR
   ===================================================================== */
const stage = $('#stage'), elsBox = $('#els'), overlay = $('#overlay'), vp = $('#vp');

function renderStage(){
  const S = scr();
  stage.style.width = S.w + 'px'; stage.style.height = S.h + 'px';
  stage.style.background = fillCSS(S.fill) || '#ffffff';
  stage.style.transform = `scale(${zoom})`;
  stage.style.setProperty('--iz', 1 / zoom);
  $('#wrap').style.width = S.w * zoom + 'px'; $('#wrap').style.height = S.h * zoom + 'px';
  $('#scrLabel').textContent = `${S.name} · ${S.w}×${S.h}`;
  elsBox.innerHTML = S.els.map(el => el.hidden ? '' :
    `<div class="el${el.kind === 'svg' ? ' contido' : ''}" data-id="${esc(el.id)}" style="${esc(elDecl(el).join('; '))}">${content(el)}</div>`).join('');
  const g = +$('#gridSize').value || 8;
  $('#mid').style.display = $('#midOn').checked ? 'block' : 'none';
  $('#grid').style.background = $('#gridOn').checked
    ? `linear-gradient(#e8799a33 1px, transparent 1px) 0 0/${g}px ${g}px, linear-gradient(90deg, #e8799a33 1px, transparent 1px) 0 0/${g}px ${g}px` : 'none';
  drawOverlay();
}
function updateNode(el){ const n = elsBox.querySelector(`[data-id="${el.id}"]`); if (n) n.style.cssText = elDecl(el).join('; '); }

function drawOverlay(guides = [], marq = null, marqShape = null){
  let h = '';
  const els = selEls().filter(e => !e.hidden), multi = els.length > 1;
  els.forEach(el => {
    const vr = visRect(el);   // caixa da parte visível; gira em volta do centro do elemento inteiro
    h += `<div class="sbox${multi ? ' multi' : ''}${el.locked ? ' locked' : ''}" style="left:${vr.x}px;top:${vr.y}px;width:${vr.w}px;height:${vr.h}px;transform-origin:${el.x + el.w / 2 - vr.x}px ${el.y + el.h / 2 - vr.y}px;transform:rotate(${+el.p.rot || 0}deg)">`;
    if (!multi && !el.locked) {
      for (const [dir, l, t, cur] of [['nw',0,0,'nwse'],['n',50,0,'ns'],['ne',100,0,'nesw'],['e',100,50,'ew'],['se',100,100,'nwse'],['s',50,100,'ns'],['sw',0,100,'nesw'],['w',0,50,'ew']])
        h += `<div class="hd" data-dir="${dir}" style="left:${l}%;top:${t}%;cursor:${cur}-resize"></div>`;
      h += `<div class="rotline"></div><div class="hd rot" data-dir="rot" title="Girar (Shift: de 15 em 15°)"></div>`;
      h += `<div class="dim">${Math.round(vr.w)} × ${Math.round(vr.h)}${+el.p.rot ? ' · ' + (+el.p.rot) + '°' : ''}</div>`;
    }
    if (el.locked) h += `<div class="dim">${svgIcon('lock', 'ico lk')} trancado</div>`;
    h += '</div>';
  });
  const mv = multi ? movel() : [];   // alças para escalar/girar a seleção toda
  if (mv.length) {
    const b = bbox(mv);
    h += `<div class="sbox gbox" style="left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px">`;
    for (const [dir, l, t, cur] of [['nw',0,0,'nwse'],['n',50,0,'ns'],['ne',100,0,'nesw'],['e',100,50,'ew'],['se',100,100,'nwse'],['s',50,100,'ns'],['sw',0,100,'nesw'],['w',0,50,'ew']])
      h += `<div class="hd" data-g="1" data-dir="${dir}" style="left:${l}%;top:${t}%;cursor:${cur}-resize"></div>`;
    h += `<div class="rotline"></div><div class="hd rot" data-g="1" data-dir="rot" title="Girar a seleção (Shift: de 15 em 15°)"></div>`;
    h += `<div class="dim">${Math.round(b.w)} × ${Math.round(b.h)} · ${mv.length} itens</div></div>`;
  }
  guides.forEach(g => h += g.v
    ? `<div class="guide" style="left:${g.v}px;top:${g.a}px;height:${g.b - g.a}px;width:calc(1px * var(--iz))"></div>`
    : `<div class="guide" style="top:${g.h}px;left:${g.a}px;width:${g.b - g.a}px;height:calc(1px * var(--iz))"></div>`);
  if ($('#rulOn').checked) {   // réguas (fora da tela, escala com o zoom) e guias do usuário
    const S = scr(), u = PX_POR[project.rulerUnit] ? project.rulerUnit : 'px', passo = u === 'px' ? 100 : 1;
    const marcas = n => { let t = ''; for (let k = 0; k * passo * PX_POR[u] <= n; k++) t += `<i style="left:${k * passo * PX_POR[u]}px">${k * passo}</i>`; return t; };
    // risquinhos na unidade: mm (ou meio cm com pouco zoom) e oitavos de pol (ou meia pol); em px ficam os de sempre
    const fino = u === 'cm' ? PX_POR.cm / 10 : 12, sub = u === 'px' ? 0 : zoom * fino >= 5 ? fino : zoom * PX_POR[u] / 2 >= 5 ? PX_POR[u] / 2 : 0;
    const riscos = u === 'px' ? '' : sub ? `;background-image:repeating-linear-gradient(90deg,var(--muted) 0 calc(1px * var(--iz)),transparent 0 ${sub}px)` : ';background-image:none';
    h += `<div class="ruler top" style="width:${S.w}px${riscos}">${marcas(S.w)}</div>`;
    h += `<div class="ruler left" style="height:${S.h}px">${marcas(S.h).replace(/left:/g, 'top:')}</div>`;
    guidesOf(S).forEach((g, i) => h += g.o === 'h'
      ? `<div class="gline h" data-o="h" data-i="${i}" style="top:${+g.pos}px;width:${+S.w}px"></div>`
      : `<div class="gline v" data-o="v" data-i="${i}" style="left:${+g.pos}px;height:${+S.h}px"></div>`);
  }
  if (marq) h += `<div class="marq${marqShape ? ' cut' : ''}" style="${marqShape === 'e' ? 'border-radius:50%;' : ''}left:${marq.x}px;top:${marq.y}px;width:${marq.w}px;height:${marq.h}px"></div>`;
  overlay.innerHTML = h;
}

function render(){ renderStage(); renderLayers(); renderScreens(); renderInspector(); renderMinhas(); renderObjetos(); renderImagensRepo(); syncTop(); }
function afterSel(){ $('#delBtn').disabled = !sel.length; drawOverlay(); marcarCamadas(); renderInspector(); }

function syncTop(){
  const S = scr();
  const i = DEVICES.findIndex(d => d[1] === S.w && d[2] === S.h);
  const iR = DEVICES.findIndex(d => d[2] === S.w && d[1] === S.h);
  $('#device').value = i >= 0 ? String(i) : iR >= 0 ? String(iR) : 'custom';
  $('#device').parentNode.title = 'Layout atual: ' + $('#device').selectedOptions[0].textContent;
  $('#delBtn').disabled = !sel.length;
  $('#zoomv').textContent = Math.round(zoom * 100) + '%';
  $('#rulUnit').value = PX_POR[project.rulerUnit] ? project.rulerUnit : 'px';
}
