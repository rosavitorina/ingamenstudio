/* =====================================================================
   IMAGENS QUE NÃO VIERAM NA IMPORTAÇÃO
   Uma captura guarda as imagens pelo endereço. Endereço relativo ("assets/ceu.png"), arquivo do PC (file://)
   ou servidor local (localhost) só existem junto do projeto original: na tela importada a imagem some ou só
   aparece neste computador (e não no HTML exportado). Aqui o estúdio lista essas imagens e busca cada uma
   na pasta do repositório que a pessoa escolher, embutindo o arquivo no projeto.
   ===================================================================== */
const RE_URL_CSS = /url\(\s*(["']?)([^"')]+)\1\s*\)/g, RE_HREF_SVG = /<image\b[^>]*?\bhref="([^"]+)"/g;
const ehLocal = u => {
  u = String(u || '').trim(); if (!u || /^(data:|#)/i.test(u)) return false;
  if (/^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?\//i.test(u)) return true;
  if (/^[a-z][a-z0-9+.-]*:/i.test(u)) return /^(file|blob):/i.test(u);
  return true;   // relativo
};
// Endereços de imagem de um elemento (foto, imagens dentro de SVG, fundos e máscaras com url())
function urlsDe(el){
  const p = el.p || {}, out = [];
  if (el.kind === 'image' && p.src) out.push(p.src);
  if (el.kind === 'svg' && p.svg) for (const m of p.svg.matchAll(RE_HREF_SVG)) out.push(m[1].replace(/&amp;/g, '&'));
  for (const css of [p.fill?.css, p.mask]) if (css) for (const m of String(css).matchAll(RE_URL_CSS)) out.push(m[2]);
  return out;
}
function imagensFaltando(S = scr()){
  if (S === 'todas') return [...new Set(project.screens.flatMap(x => imagensFaltando(x)))];
  const set = new Set();
  comPecas([...S.els, ...(S.original?.els || [])]).forEach(el => urlsDe(el).forEach(u => ehLocal(u) && set.add(u)));   // o original também: a vista dele usa as mesmas imagens
  if (S.fill?.css) for (const m of String(S.fill.css).matchAll(RE_URL_CSS)) if (ehLocal(m[2])) set.add(m[2]);
  return [...set];
}
const partesDe = u => { let s = String(u).split(/[?#]/)[0]; try { s = decodeURIComponent(s); } catch {} return s.replace(/\\/g, '/').split('/').filter(x => x && x !== '.' && !/^[a-z]+:$/i.test(x)); };
const nomeArq = u => partesDe(u).pop() || u;

// Escolhe o arquivo da pasta que mais combina com o endereço (mais pedaços do caminho iguais, de trás para frente)
function acharArquivo(url, arquivos){
  const alvo = partesDe(url); let melhor = null, nota = 0;
  for (const f of arquivos) {
    const cam = (f.webkitRelativePath || f.name).split('/');
    if (cam[cam.length - 1] !== alvo[alvo.length - 1]) continue;
    let n = 0; while (n < alvo.length && n < cam.length && cam[cam.length - 1 - n] === alvo[alvo.length - 1 - n]) n++;
    if (n > nota) { nota = n; melhor = f; }
  }
  return melhor;
}
const lerDataURL = f => new Promise((ok, erro) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = erro; r.readAsDataURL(f); });
const MAX_IMG = 8 * 1024 * 1024;

// Troca o endereço pelo arquivo embutido em todas as telas
function trocarURL(de, para){
  const tr = s => typeof s === 'string' && s.includes(de) ? s.split(de).join(para) : s;
  const deSvg = de.replace(/&/g, '&amp;');
  project.screens.forEach(S => {
    if (S.fill?.css) S.fill.css = tr(S.fill.css);
    comPecas([...S.els, ...(S.original?.els || [])]).forEach(el => {
      const p = el.p || {}; p.src = tr(p.src); if (p.fill?.css) p.fill.css = tr(p.fill.css); if (p.mask) p.mask = tr(p.mask);
      if (p.svg) p.svg = p.svg.split(`href="${deSvg}"`).join(`href="${para}"`);
    });
  });
}
let pastaRepo = null;   // a última pasta escolhida vale para as próximas importações (enquanto o estúdio fica aberto)
async function buscarNaPasta(arquivos, quieto){
  const falta = imagensFaltando('todas'); let achou = 0; const grandes = [];
  const lista = [...arquivos].filter(f => /\.(png|jpe?g|gif|webp|svg|avif|bmp|ico)$/i.test(f.name));
  for (const u of falta) {
    const f = acharArquivo(u, lista); if (!f) continue;
    if (f.size > MAX_IMG) { grandes.push(f.name); continue; }
    trocarURL(u, await lerDataURL(f)); achou++;
  }
  if (achou) { commit(); render(); }
  const resto = imagensFaltando().length;
  if (!quieto) toast(`${achou} imagem(ns) trazida(s) da pasta` + (resto ? `; ${resto} não encontrada(s)` : '') + (grandes.length ? ` (${grandes.length} acima de 8 MB ficou de fora)` : ''));
  return {achou, resto};
}
function escolherPasta(){
  const i = document.createElement('input'); i.type = 'file'; i.webkitdirectory = true; i.multiple = true; i.id = 'pastaImgs'; i.hidden = true;
  i.onchange = () => { $('#modal').classList.remove('on'); pastaRepo = [...i.files]; buscarNaPasta(pastaRepo); i.remove(); };
  document.body.appendChild(i); i.click();
}
/* O que não veio numa tela importada, para avisar a pessoa em vez de deixar um buraco sem explicação:
   local = arquivo do projeto original; bloqueada = o site não deixa usar a imagem aqui (ou ela saiu do ar);
   vazia = vídeo sem capa, desenho protegido ou imagem que ainda não tinha carregado; janela = iframe */
const abreImagem = (u, ms = 8000) => new Promise(ok => { const i = new Image(), t = setTimeout(() => ok(null), ms); i.onload = () => { clearTimeout(t); ok(true); }; i.onerror = () => { clearTimeout(t); ok(false); }; i.src = u; });
const PERDIDAS = new WeakMap();   // tela -> imagens que a captura não soube trazer; só serve ao aviso, não vai para o projeto salvo
async function conferirTela(S){
  const els = comPecas(S.els), out = [], junta = (tipo, itens) => { if (itens.length) out.push({tipo, itens}); };
  const urls = [...new Set([...els.flatMap(urlsDe), ...[...String(S.fill?.css || '').matchAll(RE_URL_CSS)].map(m => m[2])])];
  junta('local', imagensFaltando(S));
  const rede = urls.filter(u => /^https?:/i.test(u) && !ehLocal(u)), abriu = await Promise.all(rede.map(u => abreImagem(u)));
  junta('bloqueada', rede.filter((_, i) => abriu[i] === false));   // demorou (null) não é o mesmo que falhar: não acusa
  junta('enfeite', PERDIDAS.get(S) || []);
  junta('vazia', els.filter(e => e.kind === 'image' && !e.p.src).map(e => e.name));
  junta('janela', els.filter(e => /^iframe \(não capturado\)/.test(e.name)).map(e => e.name));
  return out;
}
const FALTAS = {
  local: ['imagem ficou no projeto original', 'imagens ficaram no projeto original', 'O endereço delas só funciona junto dos arquivos do site.'],
  bloqueada: ['imagem não abriu', 'imagens não abriram', 'O site de origem não deixa usar a imagem fora dele, ou ela saiu do ar.'],
  enfeite: ['imagem de enfeite ficou de fora', 'imagens de enfeite ficaram de fora', 'O site desenha isso pelo CSS, de um jeito que a captura ainda não sabe trazer.'],
  vazia: ['imagem ou vídeo veio vazio', 'imagens ou vídeos vieram vazios', 'Pode ser um vídeo sem capa ou uma imagem que ainda não tinha carregado.'],
  janela: ['conteúdo de outro site não veio', 'conteúdos de outros sites não vieram', 'Por exemplo: um mapa, um vídeo incorporado ou um anúncio. No lugar ficou uma caixa cinza.'],
};
const contaFalta = ({tipo, itens}) => `${itens.length} ${FALTAS[tipo][itens.length === 1 ? 0 : 1]}`;
const fraseFalta = f => `${contaFalta(f)}${['local', 'bloqueada', 'enfeite'].includes(f.tipo) ? ` (${f.itens.slice(0, 3).map(nomeArq).join(', ')}${f.itens.length > 3 ? '…' : ''})` : ''}. ${FALTAS[f.tipo][2]}`;
async function avisoImagens(){
  if (pastaRepo && imagensFaltando().length) await buscarNaPasta(pastaRepo, true);   // tenta antes na pasta já escolhida
  const S = scr(), l = await conferirTela(S); if (!l.length) return false;
  // a conferência leva alguns segundos: se a pessoa já abriu outra janela ou outra tela, avisa sem tomar a frente
  if (scr() !== S || $('#modal').classList.contains('on')) { toast(`Em “${S.name}”: ${l.map(contaFalta).join('; ')}.`); return true; }
  const local = l.find(x => x.tipo === 'local'), nomes = x => ['local', 'bloqueada', 'enfeite'].includes(x.tipo);
  $('#mbox').innerHTML = `<div class="mtopo"><b data-foco tabindex="-1">A tela veio, mas faltou alguma coisa</b><button data-act="close">Fechar</button></div>
    <p class="lead">O resto da página está pronto para editar. Isto não deu para trazer:</p>
    ${l.map(x => `<section class="falta"><h3>${contaFalta(x)}</h3><p>${FALTAS[x.tipo][2]}</p>${nomes(x) ? `<ul class="faltam">${x.itens.slice(0, 12).map(u => `<li><code>${esc(nomeArq(u))}</code> <small>${esc(partesDe(u).slice(-4, -1).join('/'))}</small></li>`).join('')}${x.itens.length > 12 ? `<li>… e mais ${x.itens.length - 12}</li>` : ''}</ul>` : ''}
      ${x.tipo === 'local' ? `<p>Tem a pasta do site no computador? Escolha a pasta e o Studio acha cada imagem. Se o site está no GitHub, também dá para usar <b>Importar → Do GitHub</b>.</p><button class="pri" data-act="imgpasta">Escolher a pasta do site</button>` : ''}</section>`).join('')}
    ${l.some(x => ['bloqueada', 'vazia'].includes(x.tipo)) ? '<p>Para pôr uma imagem no lugar: clique no espaço dela na tela e, no Inspetor, use <b>Enviar do computador</b>.</p>' : ''}
    <div><button data-act="close">Entendi</button></div>${local ? '\n    <p class="hint">Dá para escolher a pasta depois: com nada selecionado, o Inspetor mostra o mesmo botão.</p>' : ''}`;
  $('#modal').classList.add('on');
  return true;
}

/* ---------- Imagens do repositório (aba Componentes) ----------
   Imagens que a página só mostraria pelo JavaScript (carrossel, galeria, foto que troca): a importação pelo GitHub
   não sabe onde elas entram na tela, então guarda no projeto e a pessoa arrasta para onde quiser. */
const medirImagem = src => new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth || 300, i.naturalHeight || 180]); i.onerror = () => ok([300, 180]); i.src = src; });
async function guardarImagemRepo(nome, src){
  const l = (project.imagensRepo ||= []);
  if (!src || l.some(m => m.src === src)) return false;
  const [w, h] = await medirImagem(src), k = Math.min(1, 320 / Math.max(w, h));
  l.push({nome: String(nome), src, w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k))});
  return true;
}
function addImagemRepo(i, x, y){
  const m = project.imagensRepo?.[i]; if (!m) return;
  const {el} = createEl('c:img');
  Object.assign(el, {name: uniqueName(m.nome.split('/').pop()), w: m.w, h: m.h, x: Math.round(x - m.w / 2), y: Math.round(y - m.h / 2)});
  Object.assign(el.p, {src: m.src, fill: {...el.p.fill, type: 'none'}, bgClip: 'text', radius: 0, fit: 'contain'});
  scr().els.push(el); sel = [el.id]; commit(); render();
  prepararImagem(m.src).then(r => { usarImagem(el, r); commit(); render(); }).catch(() => {});   // corta as bordas transparentes
}
let assinaturaRepo = null;
function renderImagensRepo(){
  const box = $('#imgsRepo'), l = project.imagensRepo || []; if (!box) return;
  const ass = l.map(m => m.nome + m.src.length).join('|'); if (ass === assinaturaRepo) return;   // data: URIs são grandes: só redesenha se mudou
  assinaturaRepo = ass;
  box.innerHTML = l.length ? `<h4>Imagens do repositório</h4><p class="hint" style="margin:0 0 6px">Vieram do GitHub mas só aparecem pelo JavaScript da página. Arraste para a tela ou clique.</p>
    <div class="tiles t3">${l.map((m, i) => `<div class="tile minha" draggable="true" data-key="repoimg:${i}" title="${esc(m.nome)}"><img class="sw mini" draggable="false" src="${esc(m.src)}" alt="" style="object-fit:contain"><span class="mn">${esc(m.nome.split('/').pop())}</span><button class="mdel" data-repoimgdel="${i}" title="Tirar da lista">✕</button></div>`).join('')}</div>` : '';
}
function tirarImagemRepo(i){ const m = project.imagensRepo?.[i]; if (!m || !confirm(`Tirar “${m.nome}” das imagens do repositório?`)) return; project.imagensRepo.splice(i, 1); commit(); renderImagensRepo(); }

/* ---------- Imagem enviada do computador ----------
   PNG transparente entra transparente: sem fundo, com as bordas vazias cortadas (a caixa de seleção abraça o desenho)
   e com o Preenchimento pintando o desenho em vez da caixa. */
const carregarImg = src => new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = src; });
const ehSVG = src => /^data:image\/svg|\.svg([?#]|$)/i.test(src);
// Reduz para no máx. `max` px e, se `aparar`, corta as bordas transparentes. Devolve {src, w, h, reduziu}.
async function prepararImagem(src, bytes = 0, aparar = true, max = 1600){
  const img = await carregarImg(src), W0 = img.naturalWidth, H0 = img.naturalHeight;
  if (!W0 || !H0 || ehSVG(src)) return {src, w: W0 || 300, h: H0 || 180};   // SVG continua vetor
  const k = Math.min(1, max / Math.max(W0, H0)), W = Math.max(1, Math.round(W0 * k)), H = Math.max(1, Math.round(H0 * k));
  const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(img, 0, 0, W, H);
  let b = {x: 0, y: 0, w: W, h: H};
  if (aparar) try {
    // pixel conta se passar de ~10% de opacidade (sombra/brilho quase invisível não alarga a caixa)
    const a = c.getContext('2d').getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[(y * W + x) * 4 + 3] > 24) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 >= 0) b = {x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1};
  } catch { /* imagem de outro site: não dá para ler os pixels, fica inteira */ }
  const cortou = b.w < W || b.h < H, reduziu = k < 1 || bytes > 1.2e6;
  if (!cortou && !reduziu) return {src, w: W, h: H};
  const o = document.createElement('canvas'); o.width = b.w; o.height = b.h; o.getContext('2d').drawImage(c, b.x, b.y, b.w, b.h, 0, 0, b.w, b.h);
  try { return {src: o.toDataURL(reduziu ? 'image/webp' : 'image/png', .85), w: b.w, h: b.h, reduziu}; }
  catch { return {src, w: W0, h: H0}; }
}
// Põe a imagem no elemento com a caixa na proporção do desenho (cabendo na caixa atual, mesmo centro).
// Imagem nova (`nova`) entra sem fundo e com o Preenchimento pintando o desenho.
function usarImagem(el, r, nova = true){
  const k = Math.min(el.w / r.w, el.h / r.h), cx = el.x + el.w / 2, cy = el.y + el.h / 2;
  el.w = Math.max(1, Math.round(r.w * k)); el.h = Math.max(1, Math.round(r.h * k)); el.x = Math.round(cx - el.w / 2); el.y = Math.round(cy - el.h / 2);
  Object.assign(el.p, {src: r.src, fit: 'contain'});
  if (nova) {
    if (el.p.bgClip !== 'text') el.p.fill = {...el.p.fill, type: 'none'};
    Object.assign(el.p, {radius: 0, bgClip: 'text'});
    delete el.p.vis; delete el.p.cuts;   // recortes eram da imagem anterior
  }
}
async function ajustarCaixaImagem(){
  const el = selEls()[0]; if (!el || el.kind !== 'image' || !el.p.src) return;
  if (el.p.cuts?.items?.length) return toast('Desfaça o recorte antes de ajustar a caixa.');
  try { usarImagem(el, await prepararImagem(el.p.src), false); commit(); render(); toast('Caixa ajustada ao desenho.'); }
  catch { toast('Não consegui ler essa imagem.'); }
}
// Arquivo de imagem solto no canvas vira um elemento de imagem
function soltarArquivos(files, x, y){
  const f = [...files].find(f => /^image\//.test(f.type)); if (!f) return false;
  const {el} = createEl('c:img');
  el.name = uniqueName(f.name.replace(/\.[^.]+$/, '') || 'Imagem');
  el.w = el.h = Math.max(el.w, el.h); el.x = Math.round(x - el.w / 2); el.y = Math.round(y - el.h / 2);   // caixa quadrada: a imagem encaixa sem achatar
  scr().els.push(el); sel = [el.id]; render();
  uploadImage(f, el, 'p.src');
  return true;
}
