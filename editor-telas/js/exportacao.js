/* =====================================================================
   EXPORTAÇÃO: gera HTML a partir do JSON (nunca do DOM do editor)
   ===================================================================== */
/* opcoes.telas: exporta só essas telas (a prévia usa para mostrar o original); um vínculo para tela que não está ali
   não vira data-go. opcoes.semAjuste: para a prévia do Studio, que escala por fora; o script interno só troca de tela,
   avisa o tamanho da tela nova e repassa o Esc. É outro texto fixo, com o próprio hash na CSP do editor. */
function exportHTML(startId, opcoes = {}){
  const used = new Set(['Inter']), animsUsadas = new Set(); let css = '', body = '';
  const telas = opcoes.telas || project.screens, start = startId || telas[0].id;
  telas.forEach((s, si) => {
    const sc = `tela-${si + 1}`, names = {};
    css += `.${sc} {\n  width: ${s.w}px;\n  height: ${s.h}px;\n  background: ${fillCSS(s.fill) || '#ffffff'};\n}\n`;
    let inner = '';
    comPecas(s.els).forEach(el => { if (!el.hidden && isTextual(el)) used.add(el.p.font); });   // fontes das peças mescladas também
    s.els.forEach(el => {
      if (el.hidden) return;
      let cls = `${sc}__${slug(el.name)}`; names[cls] = (names[cls] || 0) + 1; if (names[cls] > 1) cls += '-' + names[cls];
      if (ANIMS[el.p.anim?.type]) animsUsadas.add(el.p.anim.type);
      css += `.${cls} {\n  position: absolute;\n  ${[...elDecl(el), ...animDecl(el.p)].join(';\n  ')};\n}\n`;
      const tag = el.tag || 'div', target = telas.find(x => x.id === el.p.link);
      const attrs = (target ? ` data-go="s-${target.id}"` : '') + (tag === 'a' ? ' href="#"' : '') + (tag === 'button' ? ' type="button"' : '');
      inner += tag === 'hr' ? `    <div class="${cls}" role="separator"${attrs}></div>\n` : `    <${tag} class="${cls}"${attrs}>${content(el)}</${tag}>\n`;
    });
    body += `  <section class="screen ${sc}" id="s-${s.id}" aria-label="${esc(s.name)}"${s.id === start ? '' : ' hidden'}>\n${inner}  </section>\n`;
  });
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(project.name)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
${[...used].filter(f => f in FONTS).map(f => `  <link rel="stylesheet" href="${esc(fontURL([f]))}">\n`).join('')}${[...(project.fontLinks || []).map(esc), ...[...used].filter(f => !(f in FONTS) && !GENERIC.test(f) && !capturedFont(f)).map(f => fontURL([f]))].map(h => `  <link rel="stylesheet" href="${h}">\n`).join('')}
  <style>
${(project.fontFaces || []).map(cleanFontFace).filter(Boolean).map(r => r + '\n').join('')}* { margin: 0; padding: 0; box-sizing: border-box; }
html, body { height: 100%; }
body { display: flex; align-items: center; justify-content: center; overflow: hidden; background: #0f1115; font-family: 'Inter', sans-serif; }
.screen { position: relative; overflow: hidden; flex: none; }
.screen[hidden] { display: none; }
button { all: unset; box-sizing: border-box; cursor: pointer; }
input { all: unset; width: 100%; color: inherit; font: inherit; }
input::placeholder { color: inherit; opacity: 1; }
a { text-decoration: none; }
li { list-style: none; }
[data-go] { cursor: pointer; }
${opcoes.semAjuste ? '' : CSS_EXPORTADO}${css.replace(/<\//g, '<\\/')}${animKeyframes(animsUsadas)}  </style>
</head>
<body>
${body}  <script>${opcoes.semAjuste ? SCRIPT_PREVIA : SCRIPT_EXPORTADO}<\/script>
</body>
</html>
`;
}
const SCRIPT_PREVIA = `
    // Prévia do Studio: quem escala é o painel; aqui só troca de tela, avisa o tamanho dela e repassa o Esc
    function avisar(s) { parent.postMessage({ tipo: 'previa-tela', id: s.id.slice(2), w: s.offsetWidth, h: s.offsetHeight }, '*'); }
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-go]');
      if (!t) return;
      e.preventDefault();
      document.querySelectorAll('.screen').forEach(function (s) { s.hidden = s.id !== t.dataset.go; if (!s.hidden) avisar(s); });
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') parent.postMessage({ tipo: 'previa-esc' }, '*'); });
    var v = document.querySelector('.screen:not([hidden])');
    if (v) avisar(v);
  `;
// Só no arquivo exportado: quem rola é a página, e o body cresce com a tela (com altura fixa, o centro cortaria o topo dela)
const CSS_EXPORTADO = `html { overflow: hidden auto; }
body { height: auto; min-height: 100%; overflow: visible; }
.screen { transform-origin: 0 0; }
`;
const SCRIPT_EXPORTADO = `
    // Ajusta a tela à largura da janela (sem ampliar), rola se ela for mais alta e troca de tela nos links
    function fit() {
      var d = document.documentElement, s = document.querySelector('.screen:not([hidden])');
      if (!s) return;
      var w = s.offsetWidth, h = s.offsetHeight;
      d.style.overflowY = 'hidden';
      // a barra de rolagem ocupa largura: decide se ela aparece antes de medir
      if (h * Math.min(1, d.clientWidth / w) > d.clientHeight) d.style.overflowY = 'scroll';
      var k = Math.min(1, d.clientWidth / w);
      s.style.transform = 'scale(' + k + ')';
      // scale não muda o espaço ocupado: a margem negativa desconta a sobra
      s.style.margin = '0 ' + w * (k - 1) + 'px ' + h * (k - 1) + 'px 0';
    }
    document.addEventListener('click', function (e) {
      var t = e.target.closest('[data-go]');
      if (!t) return;
      e.preventDefault();
      document.querySelectorAll('.screen').forEach(function (s) { s.hidden = s.id !== t.dataset.go; });
      fit();
      scrollTo(0, 0);
    });
    addEventListener('resize', fit);
    fit();
  `;
// Exportar: primeiro para que serve cada arquivo; o código fica recolhido, para quem quiser copiar
function showExport(){
  $('#mbox').innerHTML = `<div class="mtopo"><b>Exportar</b><button data-act="close">Fechar</button></div>
    <div class="escolhas tres">
      <button class="escolha" data-act="dlhtml"><b>Publicar o site</b><span>Um arquivo HTML com todas as telas e os cliques entre elas. Abre em qualquer navegador</span><small>Baixar index.html</small></button>
      <button class="escolha" data-act="savejson"><b>Continuar depois</b><span>O projeto editável. Para voltar a ele, aqui ou em outro computador: Importar → Do computador</span><small>Baixar projeto (.json)</small></button>
      <button class="escolha" data-act="dlpng"><b>Imprimir ou postar</b><span>A tela aberta como imagem, em 300 dpi. Impressa em 100%, sai do tamanho da régua</span><small>Baixar PNG (tamanho real)</small></button>
    </div>
    <details class="codigo"><summary>Ver o código HTML</summary>
      <button data-act="copycode">Copiar código</button>
      <textarea id="code" readonly spellcheck="false" aria-label="Código HTML exportado">${esc(exportHTML())}</textarea></details>`;
  $('#modal').classList.add('on');
}
function showHelp(){
  const k = [['Arrastar da paleta','cria o elemento'],['Clique / Shift+clique','seleciona / adiciona à seleção'],['Alt+clique','seleciona o elemento de baixo (camadas sobrepostas)'],['Duplo clique no texto','edita; selecione letras e use N, I, S, R, cor (ou Ctrl+B / Ctrl+I / Ctrl+U)'],['Arrastar no vazio','seleção por área'],
    ['Alças','redimensionar (Shift mantém proporção)'],['Duplo clique no texto','editar no canvas'],['Setas / Shift+setas','mover 1px / 10px'],
    ['Ctrl+Z / Ctrl+Shift+Z','desfazer / refazer'],['Ctrl+C / Ctrl+V','copiar / colar (também entre telas)'],['Ctrl+D','duplicar'],
    ['Ctrl+A','selecionar tudo'],['Ctrl+L','trancar / destrancar a posição'],['Ctrl+G / Ctrl+Shift+G','agrupar / desagrupar'],['Ctrl+E','mesclar as camadas selecionadas em uma (com um elemento só: mescla com o que está logo atrás)'],['Shift+H / Shift+V','espelhar na horizontal / vertical'],['Régua (barra de cima)','arraste para criar uma guia'],['Ctrl+] / Ctrl+[','avançar / recuar um passo (passa pela camada que encosta)'],['Ctrl+Shift+] / Ctrl+Shift+[','frente de tudo / atrás de tudo'],['Delete','excluir'],
    ['Ctrl+roda','zoom'],['Espaço+arrastar','mover a vista'],['Esc','limpar seleção'],['Ctrl+S','baixar o projeto (.json); o salvamento neste navegador é automático'],
    ['No celular','Ferramentas e Inspetor ficam na barra de baixo; arrastar um dedo move a vista, um toque seleciona e aí dá para arrastar o elemento, dois dedos dão zoom, toque duplo no texto edita']];
  $('#mbox').innerHTML = `<div class="mtopo"><b>Atalhos</b><button data-act="close">Fechar</button></div>
    <table>${k.map(([a, b]) => `<tr><td><kbd>${a}</kbd></td><td>${b}</td></tr>`).join('')}</table>`;
  $('#modal').classList.add('on');
}
// Importar: escolher de onde vem (computador, GitHub, link ou favorito) numa janela só
function showImportar(){
  $('#mbox').innerHTML = `<div class="mtopo"><b>Importar</b><button data-act="close">Fechar</button></div>
    <div class="escolhas">
      <button class="escolha" data-act="impfile"><b>Do computador</b><span>Um projeto (.json) salvo antes ou uma captura de página</span></button>
      <button class="escolha" data-act="github"><b>Do GitHub</b><span>As páginas .html de um repositório viram telas</span></button>
      <button class="escolha" data-act="capture"><b>Por link</b><span>Cole o endereço de uma página publicada e ela vira uma tela</span></button>
      <button class="escolha" data-act="navegar"><b>Navegar e capturar</b><span>Para telas que o link não mostra, por exemplo um menu aberto ou um carrinho cheio (no computador)</span></button>
    </div>`;
  $('#modal').classList.add('on');
}
$('#modal').onclick = e => { if (e.target.id === 'modal') $('#modal').classList.remove('on'); };
