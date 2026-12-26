/* =====================================================================
   INSPETOR
   ===================================================================== */
// Link que veio na página importada: mostra o endereço e, sem vínculo, por que não ligou (p.linkSem, de js/vinculos.js)
const MOTIVO_LINK = {nenhuma: ' (nenhuma tela importada corresponde)', ambiguo: ' (mais de uma tela corresponde: escolha acima)', mesma: ' (aponta para esta mesma página)', fora: ' (link para fora do projeto)',
  rota: ' (rota montada por JavaScript: escolha acima)'};
const linkOriginal = p => p.href ? `<p class="hint">${esc('Link original: ' + p.href + (!project.screens.some(s => s.id === p.link) && MOTIVO_LINK[p.linkSem] || ''))}</p>` : '';   // sem vínculo para tela que existe: diz por quê
const F = {
  num:(k, v, l, step = 1, full, min, max) => `<label class="f${full ? ' full' : ''}"><span>${l}</span><input type="number" data-k="${k}" value="${esc(v)}" step="${step}"${min !== undefined ? ` min="${min}"` : ''}${max !== undefined ? ` max="${max}"` : ''}></label>`,
  col:(k, v, l) => `<label class="f"><span>${l}</span><input type="color" data-k="${k}" value="${colHex(v)}"></label>`,
  // cor que pode ser transparente (gradientes e texturas): seletor + caixa "Transparente"
  colT:(k, v, l) => { const tr = v === 'transparent', ant = TRANSP_ANT.get(k) || '#ffffff';
    return `<div class="f"><span>${l}</span><div class="colt${tr ? ' tr' : ''}"><input type="color" data-k="${k}" value="${colHex(tr ? ant : v)}"${tr ? ' disabled' : ''} aria-label="${l}">` +
      `<label class="trp" title="Deixar esta cor transparente (mostra o que está atrás)"><input type="checkbox" data-tr="${k}"${tr ? ' checked' : ''}>Transparente</label></div></div>`; },
  sel:(k, v, l, opts, full, n) => `<label class="f${full ? ' full' : ''}"><span>${l}</span><select data-k="${k}"${n ? ' data-t="n"' : ''}>${opts.map(o => { const [a, b] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(a)}"${String(a) === String(v) ? ' selected' : ''}>${esc(b)}</option>`; }).join('')}</select></label>`,
  chk:(k, v, l) => `<label class="f chk"><input type="checkbox" data-k="${k}"${v ? ' checked' : ''}><span>${l}</span></label>`,
  txt:(k, v, l) => `<label class="f full"><span>${l}</span><textarea data-k="${k}" rows="3">${esc(v)}</textarea></label>`,
  line:(k, v, l) => `<label class="f full"><span>${l}</span><input data-k="${k}" value="${esc(v)}"></label>`,
  // Em seções do elemento selecionado há um cadeado: trancada, a seção fica recolhida e travada (js/trancas.js)
  sec:(t, body, open = true) => {
    const id = SECCTX && secIdOf(t), lk = id && secLocked(SECCTX, id);
    if (!id) return `<details${open ? ' open' : ''}><summary>${t}</summary><div class="grid">${body}</div></details>`;
    return `<details${open && !lk ? ' open' : ''}><summary>${lk ? '🔒 ' : ''}${t}<button class="slock${lk ? ' on' : ''}" data-seclock="${id}" title="${lk ? 'Destrancar esta seção' : 'Trancar esta seção (recolhe e trava)'}" aria-label="${lk ? 'Destrancar esta seção' : 'Trancar esta seção'}">${svgIcon(lk ? 'lock' : 'unlock')}</button></summary>` +
      `<div class="grid${lk ? ' secl' : ''}">${lk ? body.replace(/<(input|select|textarea|button) /g, '<$1 disabled ') : body}</div></details>`;
  },
};
// campos que mudam a altura do texto (a caixa do texto solto acompanha: js/canvas.js caberTexto)
const MUDA_ALTURA = /^p\.(text|size|lh|font|weight|ls|italic|upper|nowrap|pad|padT)$/;
const FILL_TYPES = [['none','Nenhum'],['solid','Cor sólida'],['linear','Gradiente linear'],['radial','Gradiente radial'],['conic','Gradiente cônico'],['mirror','Gradiente reflexo'],['image','Imagem'],['mesh','Gradiente de malha'],['pattern','Textura (poá, listras…)'],['raw','CSS livre']];
// Converte rgb()/rgba() para #rrggbb (o seletor de cor só aceita hex)
function colHex(v){
  if (/^#[0-9a-f]{6}$/i.test(v)) return v;
  const m = String(v).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return m ? '#' + [m[1], m[2], m[3]].map(n => (+n).toString(16).padStart(2, '0')).join('') : '#000000';
}
const TRANSP_ANT = new Map();   // última cor antes de marcar "Transparente" (para voltar a ela ao desmarcar)
function fillFields(pre, f){
  let h = F.sel(pre + '.type', f.type, 'Tipo', FILL_TYPES, true);
  if (f.type === 'raw') return h + F.txt(pre + '.css', f.css || '', 'CSS do fundo (valor de background)');
  if (f.type === 'image') return h + `<label class="f full"><span>Imagem de fundo</span><input type="file" accept="image/*" data-upload="${pre}.src"></label>`;
  if (f.type === 'pattern') {   // texturas (js/gradientes.js): amostras clicáveis + cores, tamanho e espessura
    const pat = TEXTURAS[f.pat] ? f.pat : 'dots';
    h += `<div class="grads texs">${Object.entries(TEXTURAS).map(([k, n]) => `<i data-pat="${pre}|${k}" title="${n}"${k === pat ? ' class="on"' : ''} style="${esc('background:' + texturaCSS({...f, pat: k, size: 12, thick: undefined}))}"></i>`).join('')}</div>`;
    h += F.sel(pre + '.pat', pat, 'Textura', Object.entries(TEXTURAS), true) + F.colT(pre + '.c1', f.c1, 'Cor do fundo') + F.colT(pre + '.c2', f.c2 || '#741b2f', 'Cor do desenho') +
      F.num(pre + '.size', f.size ?? 20, 'Tamanho (px)', 1, false, 2);
    if (pat in TEX_ESPESSURA) h += F.num(pre + '.thick', f.thick ?? TEX_ESPESSURA[pat], 'Espessura (%)', 5, false, 1, 100);
    if (pat === 'stripes') h += F.num(pre + '.angle', f.angle ?? 45, 'Ângulo (°)');
    return h;
  }
  const paradas = ['linear', 'radial', 'conic'].includes(f.type) && f.stops && f.stops.length >= 2;
  if (f.type !== 'none' && !paradas) h += f.type === 'solid' ? F.col(pre + '.c1', f.c1, 'Cor') : F.colT(pre + '.c1', f.c1, 'Cor 1');
  if (f.type === 'mesh') h += F.colT(pre + '.c2', f.c2 || '#ff4f9a', 'Cor 2 (canto sup. dir.)') + F.colT(pre + '.c3', f.c3 || '#0e0b0c', 'Cor 3 (canto inf. esq.)') + F.colT(pre + '.c4', f.c4 || '#ffe3ef', 'Cor 4 (canto inf. dir.)');
  if (paradas) h += f.stops.map((s, i) => F.colT(`${pre}.stops.${i}.c`, s.c, `Parada ${i + 1}`) + `<label class="f"><span>Posição (%)</span><input type="number" data-k="${pre}.stops.${i}.pos" value="${esc(s.pos)}" min="0" max="100" step="1"></label>` +
    (f.stops.length > 2 ? `<div class="row full"><button data-act="delstop" data-pre="${pre}" data-i="${i}">Remover parada ${i + 1}</button></div>` : '')).join('');
  if (['linear', 'radial', 'conic'].includes(f.type)) h += `<div class="row full"><button data-act="addstop" data-pre="${pre}">+ Adicionar parada de cor</button></div>`;
  if (!['none','solid','mesh'].includes(f.type)) {
    if (!paradas) h += F.colT(pre + '.c2', f.c2 || '#ff4f9a', 'Cor 2');
    if (f.type !== 'radial') h += F.num(pre + '.angle', f.angle ?? 135, 'Ângulo (°)');
    if (f.type === 'radial' || f.type === 'conic') h += F.num(pre + '.cx', f.cx ?? 50, 'Centro X (%)') + F.num(pre + '.cy', f.cy ?? 50, 'Centro Y (%)');
    h += `<div class="grads">${GRADS.map((g, i) => `<i data-grad="${pre}|${i}" style="background:linear-gradient(135deg,${g[0]},${g[1]})"></i>`).join('')}</div>`;
  }
  return h;
}
function fontPicker(cur){
  const extra = cur in FONTS || cur in SISTEMA_FONTES ? '' : `<div class="fopt on" data-font="${esc(cur)}" style="font-family:'${esc(cur)}'">${esc(cur)} <small>(da captura)</small></div>`;
  return `<div class="f full"><span>Fonte</span><div class="fontpick"><input class="fsearch" placeholder="Buscar fonte…"><div class="flist">${extra}${
    [['Do computador (Arial, Calibri…)', SISTEMA_FONTES], ...Object.entries(FONT_GROUPS)].map(([g, fs]) => `<div class="fgrp">${g}</div>` + Object.keys(fs).map(f =>
      `<div class="fopt${f === cur ? ' on' : ''}" data-font="${f}" style="font-family:${pilhaFonte(f)}">${f}</div>`).join('')).join('')}</div></div></div>` +
    (cur in SISTEMA_FONTES ? '<p class="hint" style="margin-top:4px">Fonte do computador: quem não tiver ela instalada vê uma parecida.</p>' : '');
}
// Ordem das camadas: os 4 passos e o menu "logo acima de…" (lista de cima para baixo, como a aba Camadas)
function ordemRow(els){
  const S = scr(), min = Math.min(...els.map(e => S.els.indexOf(e))), abaixo = S.els.slice(0, min).reverse().find(e => !sel.includes(e.id));
  const outros = [...S.els].reverse().filter(e => !sel.includes(e.id));
  const opts = outros.map(e => `<option value="${esc(e.id)}"${e === abaixo ? ' selected' : ''}>${esc(e.name)}${e.hidden ? ' (oculto)' : ''}</option>`).join('');
  return `<div class="row ordem"><button data-act="front" title="Para a frente de tudo (Ctrl+Shift+])">⤒ Frente</button><button data-act="fwd" title="Um passo para a frente (Ctrl+])">↑ Avançar</button>` +
    `<button data-act="bwd" title="Um passo para trás (Ctrl+[)">↓ Recuar</button><button data-act="back" title="Para trás de tudo (Ctrl+Shift+[)">⤓ Trás</button></div>` +
    (outros.length ? `<label class="f full"><span>Ordem: colocar logo acima de</span><select id="ordemSel">${opts}<option value="_fundo"${abaixo ? '' : ' selected'}>— atrás de tudo —</option></select></label>` : '');
}
function renderInspector(){
  _renderInspector();
  // rolar até a fonte em uso pede o layout da página: fica para o próximo quadro, junto com o resto
  requestAnimationFrame(() => { const on = document.querySelector('#right .fopt.on'); if (on) on.parentNode.scrollTop = on.offsetTop - 70; });
}
function _renderInspector(){
  const box = $('#right'), els = selEls(), S = scr();
  SECCTX = els.length === 1 ? els[0] : null;
  if (!els.length) {
    const falta = imagensFaltando();
    box.innerHTML = `<div class="title">Tela <small>nada selecionado</small></div>` +
      (falta.length ? `<div class="avisoimg"><b>${falta.length} imagem(ns) não vieram na importação</b><span>Estão apontando para arquivos do projeto original.</span><button class="pri" data-act="imgpasta">Buscar na pasta do repositório</button></div>` : '') +
      F.sec('Tela', F.line('name', S.name, 'Nome') + F.num('w', S.w, 'Largura') + F.num('h', S.h, 'Altura')) +
      F.sec('Fundo', fillFields('fill', S.fill)) +
      `<p class="hint">Arraste componentes da esquerda para a tela. Clique para selecionar, Shift+clique para vários, arraste no vazio para selecionar em área. Tecla <b>?</b> mostra os atalhos.</p>`;
    return;
  }
  const tudo = els.every(allLocked), cadeadoTudo = `<button class="lockb" data-act="lockall" title="${tudo ? 'Destrancar' : 'Trancar'} todas as seções">${svgIcon(tudo ? 'lock' : 'unlock')} Tudo</button>`;
  const cadeado = cadeadoTudo + `<button class="lockb${els.every(e => e.locked) ? ' on' : ''}" data-act="lock" title="Trancar / destrancar a posição (Ctrl+L)" aria-label="Trancar ou destrancar a posição">${svgIcon(els.every(e => e.locked) ? 'lock' : 'unlock')}</button>`;
  const grupo = els.length > 1 ? '<button data-act="group">Agrupar</button><button data-act="merge" title="Junta tudo em um elemento só (Ctrl+E)">Mesclar</button>' : '';
  const espelho = '<button data-act="fliph" title="Espelhar na horizontal (Shift+H)">⇋ Espelhar</button><button data-act="flipv" title="Espelhar na vertical (Shift+V)">⇵ Espelhar</button>';
  const baixo = els.length === 1 ? deBaixo(els[0]) : null;
  const comBaixo = baixo ? `<button data-act="mergedown" title="Junta com “${esc(baixo.name)}”, que está logo atrás, num elemento só (Ctrl+E)">Mesclar com o de baixo</button>` : '';
  const guardar = els.length === 1 ? '<button data-act="salvarforma" title="Guarda este elemento na aba Formas para reusar">Salvar em Minhas formas</button>' : '';
  const solta = els.some(e => e.group) ? '<button data-act="ungroup">Desagrupar</button>' : '';
  const actions = `<div class="row">${grupo}${comBaixo}${solta}<button data-act="dup">Duplicar</button><button data-act="del" style="color:var(--danger)">Excluir</button>${espelho}${guardar}</div>` + ordemRow(els);
  const alignRow = `<div class="row">${[['al-l','⇤ Esq'],['al-c','↔ Centro'],['al-r','Dir ⇥'],['al-t','⤒ Topo'],['al-m','↕ Meio'],['al-b','Base ⤓']].map(([a, t]) => `<button data-act="${a}">${t}</button>`).join('')}
    ${els.length > 2 ? '<button data-act="dist-h">Distribuir ↔</button><button data-act="dist-v">Distribuir ↕</button>' : ''}</div>`;
  if (els.length > 1) {
    box.innerHTML = `<div class="title">${els.length} elementos${cadeado}</div>` + F.sec('Alinhar', alignRow + '<p class="hint">Alinha em relação à seleção.</p>') + transformSection() + cutSection(els) + F.sec('Ações', actions);
    return;
  }
  const el = els[0], p = el.p;
  let h = `<div class="title"><span class="tn" title="${esc(el.name)}">${esc(el.name)}</span> <small>${esc(el.kind)}</small>${cadeado}</div>`;
  h += F.sec('Camada', F.line('name', el.name, 'Nome') +
    F.sel('p.link', p.link, 'Ao clicar, ir para', [['', '— nenhuma —'], ...project.screens.filter(s => s.id !== cur).map(s => [s.id, s.name])], true) + linkOriginal(p) + actions);
  // Trancado: a seção de posição vem recolhida e travada, deixando as outras em foco
  const vr = visRect(el), pos = F.num('x', R(vr.x), 'X') + F.num('y', R(vr.y), 'Y') + F.num('w', R(vr.w), 'Largura') + F.num('h', R(vr.h), 'Altura') +
    F.num('p.rot', p.rot, 'Rotação (°)') + `<div></div>` + alignRow + '<p class="hint">Com 1 elemento, alinha em relação à tela.</p>';
  h += F.sec('Posição e tamanho', pos + (el.locked ? '<p class="hint">Trancado: clique no cadeado desta seção (ou Ctrl+L) para mexer na posição.</p>' : ''));
  if (isTextual(el)) {
    h += F.sec(el.kind === 'input' ? 'Placeholder e texto' : 'Texto',
      F.txt('p.text', p.text, el.kind === 'input' ? 'Placeholder' : 'Conteúdo (ou duplo clique no canvas)') +
      (p.html ? '<p class="hint">Este texto tem trechos em negrito/itálico/cor. Para manter, edite com duplo clique no canvas: mudar aqui tira a formatação dos trechos.</p>' : '') +
      (el.kind === 'input' ? F.chk('p.password', p.password, 'Campo de senha') + '<div></div>' : '') +
      fontPicker(p.font) +
      F.num('p.size', p.size, 'Tamanho') + F.sel('p.weight', p.weight, 'Peso', [100,200,300,400,500,600,700,800,900], false, true) +
      F.col('p.color', p.color, 'Cor do texto') + F.num('p.lh', p.lh, 'Altura da linha', .05) +
      F.num('p.ls', p.ls, 'Espaçamento letras', .1) + F.num('p.pad', p.pad, 'Margem interna') +
      F.sel('p.align', p.align, 'Alinhar', [['left','Esquerda'],['center','Centro'],['right','Direita'],['justify','Justificado']]) +
      F.sel('p.valign', p.valign, 'Vertical', [['start','Topo'],['center','Meio'],['end','Base']]) +
      F.num('p.strokeW', p.strokeW || 0, 'Contorno das letras', .5, false, 0, 20) + F.col('p.strokeC', p.strokeC || p.color, 'Cor do contorno') +
      F.chk('p.vazado', p.vazado, 'Letra vazada (só o contorno)') +
      F.chk('p.italic', p.italic, 'Itálico') + F.chk('p.upper', p.upper, 'MAIÚSCULAS') + F.chk('p.underline', p.underline, 'Sublinhado') + F.chk('p.nowrap', p.nowrap, 'Sem quebra de linha') + F.chk('p.clip', p.clip, 'Cortar o que passa da caixa'));
  }
  if (el.kind === 'shape') {
    let b = F.sel('p.shape', p.shape, 'Forma', Object.entries(SHAPES), true);
    if (p.shape === 'star' || p.shape === 'polygon') b += F.num('p.points', p.points, p.shape === 'star' ? 'Pontas' : 'Lados');
    if (p.shape === 'star') b += F.num('p.inner', p.inner, 'Raio interno (0–1)', .05, false, 0, 1);
    if (p.shape === 'blob') b += `<div class="row"><button data-act="blob">Gerar novo blob</button></div>`;
    h += F.sec('Forma', b);
  }
  if (el.kind === 'icon') h += F.sec('Ícone', F.sel('p.icon', p.icon, 'Ícone', Object.keys(ICONS), true) + F.col('p.color', p.color, 'Cor') + F.num('p.sw', p.sw, 'Espessura', .25) + F.chk('p.filled', p.filled, 'Preenchido'));
  if (el.kind === 'image') h += F.sec('Imagem', `<label class="f full"><span>Enviar do computador</span><input type="file" accept="image/*" data-upload="p.src"></label>` +
    F.line('p.src', p.src.startsWith('data:') ? '' : p.src, p.src.startsWith('data:') ? 'URL (imagem enviada em uso)' : 'ou URL da imagem') +
    F.sel('p.fit', p.fit, 'Ajuste', [['cover','Cobrir'],['contain','Conter'],['fill','Esticar']], true) +
    (p.src ? `<div class="row full"><button data-act="ajustarimg" title="Corta as bordas transparentes e deixa a caixa do tamanho do desenho">Ajustar a caixa ao desenho</button></div>` : ''));
  if (el.kind === 'svg') h += F.sec('SVG', F.col('p.color', p.color, 'Cor (currentColor)') + '<p class="hint">SVG capturado da página. Cores fixas dentro dele não mudam por aqui.</p>');
  if (el.kind === 'progress') h +=F.sec('Progresso', F.num('p.value', p.value, 'Valor (%)', 1, false, 0, 100) + F.col('p.color', p.color, 'Cor da barra'));
  const ondePinta = PINTA_KINDS.includes(el.kind) ? F.sel('p.bgClip', p.bgClip === 'text' ? 'text' : '', 'Pintar', [['text', el.kind === 'text' ? 'Só o texto' : 'Só o desenho'], ['', 'O fundo da caixa']], true) : '';
  h += F.sec('Preenchimento', ondePinta + fillFields('p.fill', p.fill));
  h += F.sec('Borda e cantos', (el.kind === 'shape' && ['ellipse', 'blob'].includes(p.shape) ? '' : F.num('p.radius', p.radius, 'Raio dos cantos', 1, false, 0)) + F.num('p.borderW', p.borderW, 'Espessura borda', 1, false, 0) +
    F.col('p.borderC', p.borderC, 'Cor da borda') + F.sel('p.borderS', p.borderS, 'Estilo', [['solid','Sólida'],['dashed','Tracejada'],['dotted','Pontilhada'],['double','Dupla']]));
  h += F.sec('Sombra', F.chk('p.shadow.on', p.shadow.on, 'Ativar') + F.chk('p.shadow.inset', p.shadow.inset, 'Interna') +
    F.num('p.shadow.x', p.shadow.x, 'X') + F.num('p.shadow.y', p.shadow.y, 'Y') + F.num('p.shadow.blur', p.shadow.blur, 'Desfoque') +
    F.num('p.shadow.spread', p.shadow.spread, 'Espalhar') + F.col('p.shadow.c', p.shadow.c, 'Cor') + F.num('p.shadow.a', p.shadow.a, 'Opacidade (0–1)', .05, false, 0, 1) +
    F.sel('p.shadow.soft', p.shadow.soft ?? 1, 'Suavidade', [[1, 'Dura (1 camada)'], [2, 'Leve'], [3, 'Suave'], [4, 'Bem suave'], [6, 'Esfumada']], true, true) +
    `<div class="row"><button data-act="sombra" data-s="volta" title="Sombra igual dos quatro lados">Em volta</button><button data-act="sombra" data-s="baixo" title="Só embaixo, sem vazar dos lados">Embaixo</button><button data-act="sombra" data-s="alta" title="Elemento flutuando: longa e bem suave">Elevada</button></div>`, p.shadow.on);
  h += F.sec('Efeitos', F.num('p.opacity', p.opacity, 'Opacidade (0–1)', .05, false, 0, 1) + F.num('p.glass', p.glass, 'Desfoque de fundo (vidro)', 1, false, 0) +
    F.num('p.blur', p.blur ?? 0, 'Desfoque (px)', 1, false, 0) + F.num('p.brightness', p.brightness ?? 100, 'Brilho (%)', 5, false, 0) +
    F.num('p.contrast', p.contrast ?? 100, 'Contraste (%)', 5, false, 0) + F.num('p.saturate', p.saturate ?? 100, 'Saturação (%)', 5, false, 0) +
    F.num('p.hue', p.hue ?? 0, 'Matiz (°)', 5) + F.num('p.grayscale', p.grayscale ?? 0, 'Cinza (%)', 5, false, 0, 100) +
    F.sel('p.blend', p.blend ?? 'normal', 'Modo de mistura', BLENDS, true));
  const an = p.anim || BASE.anim;
  h += F.sec('Animação', F.sel('p.anim.type', an.type, 'Tipo', [['none', 'Nenhuma'], ...Object.entries(ANIM_LABELS)], true) +
    (ANIMS[an.type] ? F.num('p.anim.dur', an.dur, 'Duração (s)', .1, false, .1) + F.num('p.anim.delay', an.delay, 'Atraso (s)', .1, false, 0) + F.chk('p.anim.loop', an.loop, 'Repetir sempre') : '') +
    '<p class="hint">A animação aparece no HTML exportado e na pré-visualização; no canvas o elemento fica parado.</p>');
  h += mesclarSection(el) + cutSection(els) + estiloSection(el);
  box.innerHTML = h;
}

// X, Y, Largura e Altura de um elemento recortado valem para a parte visível
function setCampo(o, k, v){
  if (o.p && o.kind && ['x', 'y', 'w', 'h'].includes(k) && o.p.vis) setVisRect(o, {...visRect(o), [k]: v});
  else setPath(o, k, v);
}
// Liga os campos do Inspetor ao JSON: "input" atualiza ao vivo, "change" grava no histórico
const target = () => sel.length === 1 ? byId(sel[0]) : sel.length ? null : scr();
function readField(t){
  if (t.type === 'checkbox') return t.checked;
  if (t.type === 'number' || t.dataset.t === 'n') {   // respeita min/max do campo (ex.: opacidade fica entre 0 e 1)
    let n = parseFloat(t.value) || 0;
    if (t.min !== '' && t.min !== undefined) n = Math.max(n, parseFloat(t.min));
    if (t.max !== '' && t.max !== undefined) n = Math.min(n, parseFloat(t.max));
    return n;
  }
  return t.value;
}
$('#right').addEventListener('input', e => {
  const t = e.target, k = t.dataset.k, o = target(); if (!k || !o) return;
  if (t.tagName === 'SELECT' || t.type === 'checkbox') return; // tratados no change
  setCampo(o, k, readField(t)); if (k === 'p.text') delete o.p.html;   // editar aqui troca o texto todo: perde a formatação em partes
  renderStage(); if (MUDA_ALTURA.test(k) && o.kind) { caberTexto(o); drawOverlay(); }
});
$('#right').addEventListener('input', e => {
  if (!e.target.classList.contains('fsearch')) return;
  const q = e.target.value.trim().toLowerCase(), list = e.target.nextElementSibling;
  list.querySelectorAll('.fopt').forEach(o => o.style.display = o.dataset.font.toLowerCase().includes(q) ? '' : 'none');
  list.querySelectorAll('.fgrp').forEach(g => g.style.display = q ? 'none' : '');
});
$('#right').addEventListener('change', e => {
  const t = e.target, o = target(); if (!o) return;
  if (t.dataset.upload) return uploadImage(t.files[0], o, t.dataset.upload);
  if (t.dataset.tr) {   // "Transparente" numa cor de gradiente ou textura
    const k = t.dataset.tr, atual = getPath(o, k);
    if (t.checked) { if (atual && atual !== 'transparent') TRANSP_ANT.set(k, atual); setPath(o, k, 'transparent'); }
    else setPath(o, k, TRANSP_ANT.get(k) || '#ffffff');
    commit(); renderStage(); renderInspector(); return;
  }
  const k = t.dataset.k; if (!k) return;
  // primeiro preenchimento num texto, imagem ou ícone que nunca escolheu onde pintar: pinta o conteúdo
  if (k === 'p.fill.type' && o.p && o.p.bgClip === undefined && o.p.fill.type === 'none' && PINTA_KINDS.includes(o.kind) && o.tag !== 'button') o.p.bgClip = 'text';
  setCampo(o, k, readField(t));
  if (k === 'p.link' && o.p) { o.p.linkManual = true; delete o.p.linkSem; }   // escolha à mão: a importação não muda mais
  if (k.endsWith('.pat')) delete getPath(o, k.slice(0, -4)).thick;   // cada textura tem a própria espessura padrão
  if (k === 'p.shape' && t.value === 'rounded' && !o.p.radius) o.p.radius = 28;   // mesmo padrão da paleta
  if (k === 'p.shape' && o.p?.cuts) ajustarVis(o);
  if (k === 'name' && o.els === undefined) o.name = o.name || 'Elemento';
  if (MUDA_ALTURA.test(k) && o.kind) { renderStage(); caberTexto(o); }
  commit(); renderStage(); renderLayers(); renderScreens(); syncTop();
  if (t.tagName === 'SELECT' || t.type === 'checkbox') renderInspector();
});
$('#right').addEventListener('click', e => {
  const sl = e.target.closest('[data-seclock]');
  if (sl) { e.preventDefault(); const o = target(); if (o?.p) { toggleSecLock(o, sl.dataset.seclock); commit(); render(); } return; }
  const fo = e.target.closest('.fopt');
  if (fo) { const o = target(); if (o && o.p) { o.p.font = fo.dataset.font; if (o.kind) { renderStage(); caberTexto(o); } commit(); renderStage(); renderInspector(); } return; }
  const tx = e.target.closest('[data-pat]');
  if (tx) { const [pre, pat] = tx.dataset.pat.split('|'), f = getPath(target(), pre); if (f) { f.pat = pat; delete f.thick; commit(); renderStage(); renderInspector(); } return; }
  const g = e.target.closest('[data-grad]'); if (!g) return;
  const [pre, i] = g.dataset.grad.split('|'), o = target(), f = getPath(o, pre);
  f.c1 = GRADS[i][0]; f.c2 = GRADS[i][1]; delete f.stops; commit(); renderStage(); renderInspector();
});

/* Upload de imagem: reduz para no máx. 1600px para não estourar o armazenamento.
   Na foto do elemento (p.src) também corta as bordas transparentes e ajusta a caixa ao desenho (js/imagens.js). */
async function uploadImage(file, o, path){
  if (!file) return;
  try {
    const foto = path === 'p.src' && o.kind === 'image', r = await prepararImagem(await lerDataURL(file), file.size, foto);
    if (foto) usarImagem(o, r); else setPath(o, path, r.src);
    if (r.reduziu) toast('Imagem reduzida para caber no projeto.');
    commit(); render();
  } catch { toast('Não consegui ler essa imagem.'); }
}
