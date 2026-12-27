/* =====================================================================
   PRÉVIA INTERATIVA (issue #24): usar a página de um repositório do GitHub, com o JavaScript dela, e capturar o estado.
   O projeto roda na CAIXA (caixa/), um site separado: não alcança o Studio, e um laço infinito trava só ele
   (docs/LIMITES.md). Tudo que volta de lá é dado hostil: a captura passa pela mesma limpeza de qualquer importação.
   ===================================================================== */
// Em 127.0.0.1 (desenvolvimento e testes) a caixa é a mesma pasta servida em localhost, que é outro site para o navegador
let CAIXA_URL = location.hostname === '127.0.0.1' ? `http://localhost:${location.port}/caixa/` : 'https://ingamenstudio-caixa.rovisca.workers.dev/';
const IT_MAX_CAPTURA = 8 * 1024 * 1024, IT_MAX_ELS = 3000;   // 3000: o limite da própria captura (captura.js)
const IT_VAZIO = {g: null, path: '', frame: null, pronta: null, pedido: null, montando: false, semVivo: 0, viveu: false, relogio: null, ultima: 0};
const INTERATIVO = {...IT_VAZIO};
const itEl = id => document.getElementById(id);
const interativoAberto = () => itEl('interativo').classList.contains('on');

// Por que não dá para usar aqui ('' = dá). *.workers.dev seria o mesmo site da caixa, sem isolamento; no celular o
// navegador separa os sites só em parte, e um projeto travado pode travar a aba (falta medir: docs/LIMITES.md).
function interativoFalta(){
  if (!['ingamenstudio.com.br', '127.0.0.1'].includes(location.hostname)) return 'Use ingamenstudio.com.br para a prévia interativa.';
  if (navigator.userAgentData?.mobile || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)) return 'A prévia interativa (usar a página antes de capturar) só funciona no computador.';
  return '';   // Macintosh com toque é o iPad, que se apresenta como computador
}

/* ---------- A ponte: roda DENTRO do projeto, antes do código dele ----------
   Não é defesa contra o projeto (ele roda no mesmo documento e pode trocar tudo aqui): só faz a página funcionar na
   caixa. Vai como texto (toString), então não pode usar nada de fora dela. */
function ponteDoProjeto(captura){
  const mandar = m => parent.postMessage(m, '*');   // o pai é sempre a caixa, e o que vai é só do próprio projeto
  mandar({tipo: 'vivo'}); setInterval(() => mandar({tipo: 'vivo'}), 1000);
  addEventListener('message', e => {
    if (e.source !== parent) return;
    if (e.data?.tipo === 'ancora') return seguir(e.data.ancora);
    if (e.data?.tipo !== 'capturar') return;
    let json = null; try { json = captura({baixar: false}); } catch (erro) { console.error(erro); }
    mandar({tipo: 'captura', nonce: e.data.nonce, json});
  });
  // Sem origem própria, localStorage e cookie dão erro e param o código da página: ficam em memória, até trocar de página
  const guarda = () => {
    const m = new Map(), api = {getItem: k => m.has(String(k)) ? m.get(String(k)) : null, setItem: (k, v) => { m.set(String(k), String(v)); },
      removeItem: k => { m.delete(String(k)); }, clear: () => m.clear(), key: i => [...m.keys()][i] ?? null};
    return new Proxy(api, {get: (t, k) => k === 'length' ? m.size : k in t ? t[k] : m.get(k), has: (t, k) => k in t || m.has(k),
      set: (t, k, v) => { m.set(String(k), String(v)); return true; }, deleteProperty: (t, k) => { m.delete(k); return true; }, ownKeys: () => [...m.keys()],
      getOwnPropertyDescriptor: (t, k) => m.has(k) ? {value: m.get(k), configurable: true, enumerable: true, writable: true} : undefined});
  };
  for (const n of ['localStorage', 'sessionStorage']) Object.defineProperty(window, n, {value: guarda(), configurable: true});
  Object.defineProperty(document, 'cookie', {get: () => '', set: () => {}, configurable: true});

  const seguir = href => {
    if (href[0] === '#') {
      if (location.hash === href) document.getElementById(href.slice(1))?.scrollIntoView(); else location.hash = href;
    } else if (href) mandar({tipo: /^([a-z][a-z0-9+.-]*:|\/\/)/i.test(href) ? 'bloqueado' : 'navegar', href});
  };
  // Troca o que o navegador faria por `fazer`, mas só depois do código da página e se ela não tratou o evento sozinha:
  // aba feita com <a href="#"> e formulário com preventDefault continuam valendo
  const depoisDaPagina = (e, fazer) => {
    addEventListener(e.type, x => { if (x === e && !e.defaultPrevented) { e.preventDefault(); fazer(); } }, {once: true});
    // stopPropagation: o ouvinte de cima não roda, e a página ainda pode chamar preventDefault depois
    for (const n of ['stopPropagation', 'stopImmediatePropagation']) e[n] = () => {
      Event.prototype[n].call(e); if (e.defaultPrevented) return;
      let daPagina = false; e.preventDefault(); e.preventDefault = () => { daPagina = true; };
      setTimeout(() => { if (!daPagina) fazer(); });
    };
  };
  addEventListener('click', e => {
    const a = e.composedPath().find(n => n.matches?.('a[href],area[href]')); if (!a) return;
    const href = a.getAttribute('href').trim(); if (!/^javascript:/i.test(href)) depoisDaPagina(e, () => seguir(href));
  }, true);
  // Envio que a página não trata: a CSP já barra, mas o navegador troca a página por um erro, e a caixa fecharia
  addEventListener('submit', e => {
    if ((e.submitter?.formMethod || e.target.method) !== 'dialog') depoisDaPagina(e, () => mandar({tipo: 'bloqueado', formulario: true}));
  }, true);
}
const textoDaPonte = () => `(${ponteDoProjeto})(${capturaPagina})`;

/* ---------- Aviso e autorização (dentro do diálogo do GitHub) ----------
   A autorização é a própria caixa marcada: reabrir o diálogo ou buscar outro repositório refaz o HTML e pede de novo. */
function pedirInterativo(){
  const aviso = itEl('ghAviso'); if (!aviso || GH.busy) return;
  if (!aviso.firstChild) {
    aviso.innerHTML = `<h4>Antes de abrir</h4>
      <p>Isto roda o JavaScript do repositório no seu navegador, num espaço separado do Studio: ele não vê seus projetos, seu token nem seus dados. Ele ainda pode tentar abrir endereços da internet e levar junto o conteúdo desta página. Só abra código em que você confia.</p>
      <label class="g marca"><input type="checkbox" id="ghEntendi"> Entendi, pode rodar</label>
      <div style="margin-top:10px"><button class="pri" data-act="ghabrir" disabled style="max-width:100%;overflow-wrap:anywhere;white-space:normal">Abrir</button></div>`;
    itEl('ghEntendi').onchange = e => { aviso.querySelector('[data-act=ghabrir]').disabled = !e.target.checked; };
    // abre uma página só, a primeira marcada: o botão diz qual
    const nomear = () => { aviso.querySelector('[data-act=ghabrir]').textContent = 'Abrir ' + (paginaMarcada() || ''); };
    itEl('ghOut').querySelector('.ghlist').addEventListener('change', nomear); nomear();
  }
  itEl('ghEntendi').focus(); aviso.scrollIntoView({block: 'nearest'});
}
const paginaMarcada = () => document.querySelector('#ghOut input[data-p]:checked')?.dataset.p;
function abrirMarcada(){
  if (GH.busy || !GH.g || !itEl('ghEntendi')?.checked) return;
  const p = paginaMarcada();
  if (!p) return toast('Marque ao menos uma página.');
  abrirInterativo(GH.g, p);
}

/* ---------- Painel ---------- */
const itStatus = t => { itEl('itStatus').textContent = t; };
function abrirInterativo(g, path){
  if (interativoAberto() || interativoFalta()) return;
  const frame = document.createElement('iframe');
  frame.title = 'Projeto do GitHub'; frame.referrerPolicy = 'no-referrer';   // sem sandbox: a caixa já é outro site, e com ele a origem viraria 'null'
  // g é uma cópia: os avisos (g.falhas) não se misturam com os de uma importação feita logo depois de fechar
  Object.assign(INTERATIVO, IT_VAZIO, {g: {...g}, frame, pronta: new Promise(ok => frame.addEventListener('load', ok, {once: true}))});
  frame.src = CAIXA_URL;
  itEl('itVista').querySelector('.involucro').replaceChildren(frame);
  itEl('itLargura').value = '1440'; itStatus('');
  $('#modal').classList.remove('on'); itEl('interativo').classList.add('on');
  [...document.body.children].forEach(n => { if (n.id !== 'interativo' && n.id !== 'toast' && n.tagName !== 'SCRIPT') n.inert = true; });
  requestAnimationFrame(() => { ajustarInterativo(); document.querySelector('#interativo [data-it=fechar]').focus({preventScroll: true}); });
  carregarInterativo(path);
}
function fecharInterativo(motivo = ''){
  if (!interativoAberto()) return;
  clearInterval(INTERATIVO.relogio); INTERATIVO.pedido?.pronto();
  INTERATIVO.frame.remove();   // encerra o processo do projeto, mesmo travado
  Object.assign(INTERATIVO, IT_VAZIO);
  itEl('interativo').classList.remove('on');
  [...document.body.children].forEach(n => { n.inert = false; });
  $('#top [data-act=open]')?.focus({preventScroll: true});   // é para lá que o foco volta quando o diálogo fechar
  $('#modal').classList.add('on');
  ghSt(esc(motivo)); if (motivo) toast(motivo);
}
const itMandar = m => INTERATIVO.frame.contentWindow.postMessage(m, new URL(CAIXA_URL).origin);
const IT_NAO_ABRIU = 'Não consegui abrir a prévia interativa. Confira a internet e tente de novo.';
async function carregarInterativo(path, ancora){
  const {g, frame} = INTERATIVO; if (INTERATIVO.montando) return;
  INTERATIVO.montando = true; itBotao(); itStatus(`Abrindo ${path}…`);
  try {
    // uma página por segundo: um projeto que pede para navegar sem parar gastaria a cota do GitHub da pessoa
    await new Promise(ok => setTimeout(ok, Math.max(0, INTERATIVO.ultima + 1000 - Date.now())));
    if (INTERATIVO.frame !== frame) return;
    INTERATIVO.ultima = Date.now();
    const html = await ghMontar(g, path, {scripts: true}), falhas = [...new Set(g.falhas)];
    let prazo; await Promise.race([INTERATIVO.pronta, new Promise((_, erro) => { prazo = setTimeout(() => erro(new Error(IT_NAO_ABRIU)), 15000); })]).finally(() => clearTimeout(prazo));
    if (INTERATIVO.frame !== frame) return;   // fechou enquanto montava
    INTERATIVO.pedido?.pronto();
    itMandar({tipo: 'carregar', html, ancora});
    Object.assign(INTERATIVO, {path, semVivo: 0}); INTERATIVO.relogio ??= setInterval(vigiar, 1000);
    itEl('itCaminho').textContent = path;
    itStatus(falhas.length ? `${falhas.length} recurso(s) não carregaram: ${falhas.slice(0, 4).join('; ')}${falhas.length > 4 ? '…' : ''}` : '');
  } catch (e) {
    if (INTERATIVO.frame !== frame) return;
    if (INTERATIVO.path) itStatus(`${path}: ${e.message}`); else fecharInterativo(`${path}: ${e.message}`);   // sem página nenhuma aberta, não há o que mostrar
  } finally { if (INTERATIVO.frame === frame) { INTERATIVO.montando = false; itBotao(); } }
}
// Conta batidas do próprio relógio, não a hora: se o computador dormir ou o Studio demorar, o projeto não leva a culpa
function vigiar(){
  if (document.hidden) { INTERATIVO.semVivo = 0; return; }   // aba no fundo: o navegador atrasa os relógios
  if (++INTERATIVO.semVivo > 5) fecharInterativo(INTERATIVO.viveu ? 'O projeto parou de responder, ou tentou sair da página ao abrir, e foi fechado.' : IT_NAO_ABRIU);
}
const itBotao = () => { document.querySelector('#interativo [data-it=capturar]').disabled = INTERATIVO.montando || !!INTERATIVO.pedido; };

// Só mensagens da caixa; o que veio do projeto chega num envelope (de: 'projeto') e nunca vale como aviso da caixa
addEventListener('message', e => {
  const {frame, pedido, g, path} = INTERATIVO;
  if (!frame || e.source !== frame.contentWindow || e.origin !== new URL(CAIXA_URL).origin) return;
  if (e.data?.de === 'caixa' && e.data.tipo === 'fora') return fecharInterativo('O projeto tentou abrir outro endereço e foi fechado.');
  const m = e.data?.de === 'projeto' ? e.data.m : null; if (!m || typeof m !== 'object') return;
  if (m.tipo === 'vivo') { INTERATIVO.semVivo = 0; INTERATIVO.viveu = true; }
  else if (m.tipo === 'captura') { if (pedido && m.nonce === pedido.nonce) pedido.pronto(m.grande ? {grande: true} : m.json); }
  else if (m.tipo === 'bloqueado') itStatus(m.formulario ? 'Envio de formulário não funciona aqui.' : 'Link para fora do projeto: não abre aqui.');
  else if (m.tipo === 'navegar' && typeof m.href === 'string') {
    const a = ghAcharLink(g, m.href, path), ancora = m.href.match(/#.+/)?.[0], qual = m.href.slice(0, 200);
    if (a?.caminho === path && ancora) itMandar({tipo: 'ancora', ancora});   // mesma página: rola, sem perder o estado
    else if (a?.caminho) carregarInterativo(a.caminho, ancora);
    else itStatus(a?.ambiguo ? `Mais de uma página do repositório serve para este link: ${qual}` : `Este link não leva a uma página .html do repositório: ${qual}`);
  }
});

async function capturarInterativo(){
  const {g, path, frame} = INTERATIVO;
  if (!frame || !path || INTERATIVO.pedido || INTERATIVO.montando) return null;
  const nonce = crypto.randomUUID();
  const json = await new Promise(ok => {
    const pronto = v => { clearTimeout(prazo); INTERATIVO.pedido = null; ok(v); };
    const prazo = setTimeout(() => pronto(null), 15000);
    INTERATIVO.pedido = {nonce, pronto}; itBotao(); itMandar({tipo: 'capturar', nonce});
  });
  if (INTERATIVO.frame !== frame) return null;   // fechou enquanto esperava
  itBotao(); if (json === undefined) return null;   // a página trocou no meio: não há o que avisar
  const falha = t => { itStatus(t); return null; };
  const NAO_DEU = 'Não consegui capturar este estado. Tente de novo.';
  if (json?.grande || json?.length > IT_MAX_CAPTURA) return falha('A captura passou do tamanho máximo (8 MB).');
  if (typeof json !== 'string') return falha(NAO_DEU);
  const url = `https://github.com/${g.o}/${g.r}/blob/${g.ref}/${path}`, repo = ghRepoId(g);
  const estado = 1 + Math.max(0, ...project.screens.filter(s => s.origem?.repo === repo && s.origem.caminho === path).map(s => +s.origem.estado || 0));
  const antes = cur, fontes = [project.fontLinks, project.fontFaces];   // capturaParaTela já põe as fontes no projeto
  const desfazer = t => { [project.fontLinks, project.fontFaces] = fontes; project.screens = project.screens.filter(x => x !== s); if (cur !== antes) go(antes); return falha(t); };
  let s = null;
  try {
    const data = JSON.parse(json);
    if (data?.editorTelasCaptura === 1) {
      data.url = url; delete data.base;   // de onde veio quem sabe é o Studio, não a mensagem
      if (data.screen?.els?.length > IT_MAX_ELS) { data.screen.els = [...data.screen.els].slice(0, IT_MAX_ELS); data.limite = true; }
      s = capturaParaTela(data, `${g.r} · ${path} · estado ${estado}`);
    }
  } catch (e) { console.warn(e); }
  if (!s) return desfazer(NAO_DEU);
  if (!s.els.length) return desfazer('Este estado não tem nada visível para capturar.');
  s.origem = {url, repo, caminho: path, estado};
  try { guardarOriginal(s); project.screens.push(s); ensureFonts(); ligarLinks(project.screens, resolverGithub(g)); go(s.id); }
  catch (e) { console.warn(e); return desfazer(NAO_DEU); }   // valor forjado que passou da limpeza e não desenha: a tela não fica no projeto
  commit();
  itStatus(s.limite ? 'A página tem mais elementos do que a captura guarda (3000); o fim dela pode faltar.' : '');
  toast(`Tela "${s.name}" adicionada`);
  conferirTela(s).then(l => { if (l.length && INTERATIVO.frame === frame) itStatus(`Não veio nesta tela: ${l.map(fraseFalta).join(' ')}`); });
  return s;
}

// A caixa tem sempre o tamanho da tela escolhida; quem escala para caber é o painel
function ajustarInterativo(){
  const f = INTERATIVO.frame; if (!f) return;
  const w = +itEl('itLargura').value, h = w === 390 ? 844 : 900, v = itEl('itVista'), cs = getComputedStyle(v), inv = v.querySelector('.involucro');
  const z = Math.min(1, (v.clientWidth - 2 * parseFloat(cs.paddingLeft)) / w, (v.clientHeight - 2 * parseFloat(cs.paddingTop)) / h);
  Object.assign(f.style, {width: w + 'px', height: h + 'px', transform: `scale(${z})`});
  inv.style.width = Math.floor(w * z) + 'px'; inv.style.height = Math.floor(h * z) + 'px';
}
addEventListener('resize', ajustarInterativo);
itEl('itLargura').addEventListener('change', ajustarInterativo);
itEl('interativo').addEventListener('click', e => {
  const a = e.target.closest('[data-it]')?.dataset.it;
  if (a === 'fechar') fecharInterativo(); else if (a === 'capturar') capturarInterativo();
});
