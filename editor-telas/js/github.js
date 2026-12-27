/* =====================================================================
   GITHUB: importar as páginas HTML de um repositório como telas
   Tudo roda no navegador, sem servidor. Os arquivos vêm da API do GitHub
   (ou de raw.githubusercontent.com, em repositório público sem token).
   Cada página é montada num iframe SEM JavaScript (scripts e atributos
   on* são removidos antes) e capturada como no favorito. Repositórios
   privados: token de acesso pessoal com permissão só de leitura; ele vai
   apenas no cabeçalho das chamadas à API do GitHub.
   ===================================================================== */
const GH = {g: null, busy: false, tokKey: 'importella:gh-token'};
const GH_MAX_PAGINAS = 20, GH_MAX_ARQ = 3 * 1024 * 1024, GH_MAX_HTML = 2 * 1024 * 1024;
const GH_MIME = {png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', avif: 'image/avif', svg: 'image/svg+xml',
  ico: 'image/x-icon', woff: 'font/woff', woff2: 'font/woff2', ttf: 'font/ttf', otf: 'font/otf'};
const ghEnc = p => p.split('/').map(encodeURIComponent).join('/');

// "dono/repo", "https://github.com/dono/repo", ".../tree/branch/pasta", ".../pull/7", "git@github.com:dono/repo.git"
// Em ".../tree/feat/x" não dá para saber só pelo texto onde a branch termina: ref fica com o primeiro pedaço e
// ghListar confere com o GitHub se a branch é "feat/x".
const GH_JS_PESADO = 30000;   // acima disso (em caracteres de script) a página quase sempre monta a tela com JavaScript
function ghParse(txt){
  const s = String(txt || '').trim().replace(/^git@github\.com:/i, 'https://github.com/').replace(/[?#].*$/, '').replace(/\.git$/i, '').replace(/\/+$/, '');
  const m = s.match(/^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/)?([\w.-]+)\/([\w.-]+)(?:\/tree\/([^/]+)(?:\/(.+))?|\/pull\/(\d+)(?:\/.*)?)?$/i);
  return m ? Object.assign({o: m[1], r: m[2], ref: m[3] || '', dir: m[4] || ''}, m[5] ? {pr: +m[5]} : {}) : null;
}
function ghFalha(status, tok, msg){ return Object.assign(new Error(msg), {status}); }
async function ghApi(path, raw){
  const h = {Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json'};
  if (GH.g?.tok) h.Authorization = 'Bearer ' + GH.g.tok;
  let r; try { r = await fetch('https://api.github.com' + path, {headers: h}); } catch { throw ghFalha(0, '', 'Não consegui falar com o GitHub. Verifique a conexão.'); }
  if (r.ok) return r;
  const tok = !!GH.g?.tok;
  if (r.status === 401) throw ghFalha(401, tok, 'O GitHub recusou o token (inválido ou expirado). Crie outro e cole de novo.');
  if (r.status === 429 || (r.status === 403 && r.headers.get('x-ratelimit-remaining') === '0'))
    throw ghFalha(403, tok, 'Limite de consultas do GitHub atingido' + (tok ? '.' : ' (60 por hora sem token). Informe um token para aumentar o limite.') + ' Tente de novo mais tarde.');
  if (r.status === 403) throw ghFalha(403, tok, 'Sem permissão: o token não pode ler este repositório.');
  if (r.status === 404) throw ghFalha(404, tok, tok ? 'Repositório não encontrado, ou o token não tem acesso a ele.' : 'Repositório não encontrado. Se for privado, informe um token de acesso.');
  throw ghFalha(r.status, tok, `O GitHub respondeu com erro ${r.status}.`);
}
// No máximo 6 pedidos simultâneos (muitos de uma vez fazem o GitHub recusar) e 2 novas tentativas em falha passageira
const GH_FILA = {n: 0, espera: []};
async function ghVez(fn){
  while (GH_FILA.n >= 6) await new Promise(ok => GH_FILA.espera.push(ok));
  GH_FILA.n++;
  try { return await fn(); } finally { GH_FILA.n--; GH_FILA.espera.shift()?.(); }
}
async function ghArquivo(g, path){
  for (let t = 0; ; t++) {
    try { return await ghVez(() => ghArquivo1(g, path)); }
    catch (e) { if (t >= 2 || ![0, 429, 500, 502, 503, 504].includes(e.status)) throw e; await new Promise(ok => setTimeout(ok, 700 * (t + 1))); }
  }
}
// Conteúdo de um arquivo do repositório (Response). Com token: API; sem token: raw.githubusercontent.com
async function ghArquivo1(g, path){
  if (g.tok) return ghApi(`/repos/${g.o}/${g.r}/contents/${ghEnc(path)}?ref=${encodeURIComponent(g.ref)}`, true);
  let r; try { r = await fetch(`https://raw.githubusercontent.com/${g.o}/${g.r}/${ghEnc(g.ref)}/${ghEnc(path)}`); } catch { throw ghFalha(0, '', 'Não consegui falar com o GitHub.'); }
  if (!r.ok) throw ghFalha(r.status, '', `Arquivo ${path}: erro ${r.status}.`);
  return r;
}
async function ghDataUri(g, path){
  if (!g.cache.has(path)) g.cache.set(path, (async () => {
    const size = g.files.get(path);
    if (size == null || size > GH_MAX_ARQ) return '';
    try {
      const buf = await (await ghArquivo(g, path)).arrayBuffer();
      const mime = GH_MIME[(path.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
      return await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.onerror = () => ok(''); fr.readAsDataURL(new Blob([buf], {type: mime})); });
    } catch { return ''; }
  })().then(d => { if (!d) g.cache.delete(path); return d; }));   // falha não fica guardada: a próxima página tenta de novo
  return g.cache.get(path);
}
// href relativo -> caminho dentro do repositório (null para externos, data:, âncoras…)
function ghResolve(href, de){
  href = String(href || '').trim();
  if (!href || /^(#|data:|blob:|mailto:|tel:|javascript:|about:)/i.test(href) || /^(https?:)?\/\//i.test(href)) return null;
  // o host tem de continuar o do repositório: "\\\\host\\x" e "/\\host" o navegador lê como outro site
  try { const u = new URL(href, 'https://repo.invalid/' + de); return u.host === 'repo.invalid' ? decodeURIComponent(u.pathname.slice(1)) : null; } catch { return null; }
}
// Caminho existente no repositório para um href. Sites publicados de uma subpasta (docs/, public/) ou com o nome do
// repositório no caminho ("/meu-repo/css/a.css") não batem com a raiz: tenta o final do caminho (único, ou o mais perto da página).
function ghAchar(g, href, de){
  const p = ghResolve(href, de); if (p == null) return null;
  if (g.files.has(p)) return p;
  const seg = p.split('/'), dirPag = de.split('/').slice(0, -1);
  const perto = f => { const a = f.split('/'); let i = 0; while (i < a.length - 1 && i < dirPag.length && a[i] === dirPag[i]) i++; return i; };
  for (let n = seg.length; n >= 1; n--) {
    const fim = seg.slice(-n).join('/');
    const achados = [...g.files.keys()].filter(f => f === fim || f.endsWith('/' + fim));
    if (achados.length === 1) return achados[0];
    if (achados.length > 1 && n > 1) return achados.sort((a, b) => perto(b) - perto(a))[0];
    if (achados.length > 1) break;   // só o nome do arquivo e ambíguo: melhor avisar do que adivinhar
  }
  return p;   // não existe: quem chamou registra a falta
}
/* Página do repositório para um link. Para vínculo não vale o palpite do ghAchar (casar só pelo nome do arquivo):
   só o caminho exato e os casos que a importação já conhece (prefixo /<repo>/ do GitHub Pages, site em docs/ ou public/).
   Devolve {caminho}, {ambiguo: true} (mais de um arquivo serve) ou null. */
function ghAcharLink(g, href, de){
  const p = ghResolve(href, de); if (p == null) return null;
  const pasta = p === '' || p.endsWith('/'), base = p.replace(/\/+$/, '');   // "sobre/" é a pasta: sobre/index.html, não sobre.html
  const cands = pasta ? (base ? [base + '/index.html', base + '/index.htm'] : ['index.html', 'index.htm'])
    : /\.html?$/i.test(base) ? [base] : [base + '.html', base + '.htm', base + '/index.html', base + '/index.htm'];
  const h = String(href).trim();
  if (!h.startsWith('/') || h.startsWith('//')) { const exato = cands.find(c => g.files.has(c)); return exato ? {caminho: exato} : null; }
  // link absoluto: a raiz do site publicado pode ser a do repositório, docs/ ou public/, com ou sem o nome do repositório na frente
  const RAIZES = ['', 'docs/', 'public/'], sem = c => c.startsWith(g.r + '/') ? c.slice(g.r.length + 1) : c;
  const achados = [...new Set(cands.flatMap(c => RAIZES.flatMap(r => [r + c, r + sem(c)])).filter(c => g.files.has(c)))];
  // só vale o que está na raiz de onde a própria página é publicada (página em docs/: o site sai de docs/)
  const raizDaPagina = RAIZES.find(r => r && de.startsWith(r)) || '';
  const daRaiz = achados.filter(c => raizDaPagina ? c.startsWith(raizDaPagina) : !RAIZES.some(r => r && c.startsWith(r)));
  return daRaiz.length === 1 ? {caminho: daRaiz[0]} : daRaiz.length > 1 ? {ambiguo: true} : null;
}
const ghRepoId = g => `${g.o}/${g.r}@${g.ref}`;
// Resolvedor de vínculos (js/vinculos.js) para as telas deste repositório; de outro repositório: "não sei"
const resolverGithub = g => origem => {
  if (!origem.repo) return resolverPadrao(origem);
  if (origem.repo !== ghRepoId(g)) return null;
  return href => {
    const pre = destinoDoLink(href, {url: 'https://repo.invalid/' + origem.caminho});   // só para o motivo de #topo, mailto:, vazio
    if (!pre.destino && pre.motivo) return pre;
    if (/^(https?:)?\/\//i.test(String(href).trim())) return {destino: null, motivo: 'fora'};   // outro site
    const a = ghAcharLink(g, href, origem.caminho);
    return a?.caminho ? {destino: 'gh:' + origem.repo + ':' + a.caminho} : {destino: null, motivo: a?.ambiguo ? 'ambiguo' : undefined};
  };
};
const ghFalta = (g, href, motivo) => g.falhas && g.falhas.push(`${href}${motivo ? ' (' + motivo + ')' : ''}`);
async function ghSubstituir(txt, re, fn){
  const ms = [...txt.matchAll(re)], rs = await Promise.all(ms.map(m => fn(...m)));
  let out = '', i = 0; ms.forEach((m, k) => { out += txt.slice(i, m.index) + rs[k]; i = m.index + m[0].length; });
  return out + txt.slice(i);
}
// CSS do repositório: @import e url() locais viram conteúdo/data: URIs
async function ghCss(g, css, de, nivel = 0){
  css = await ghSubstituir(css, /@import\s+(?:url\(\s*)?["']?([^"')\s;]+)["']?\s*\)?[^;]*;/g, async (m, u) => {
    const p = ghAchar(g, u, de); if (!p) return m;
    if (nivel >= 2 || !g.files.has(p)) { ghFalta(g, u, 'não encontrado'); return ''; }
    try { return await ghCss(g, await (await ghArquivo(g, p)).text(), p, nivel + 1); } catch (e) { ghFalta(g, u, e.message); return ''; }
  });
  return ghSubstituir(css, /url\(\s*(["']?)([^"')]+)\1\s*\)/g, async (m, q, u) => {
    const p = ghAchar(g, u, de); if (!p) return m;
    g.usadas?.add(p); const d = await ghDataUri(g, p); if (!d) ghFalta(g, u, g.files.has(p) ? 'não baixou' : 'não encontrado');
    return `url("${d}")`;
  });
}

// Imagens do repositório citadas só nos scripts da página (carrossel, galeria, troca de foto…). Como o JavaScript
// não roda na importação pelo GitHub, elas não aparecem: vão para g.soJs para o aviso.
async function ghImagensDoJs(g, scripts, de){
  const textos = await Promise.all(scripts.map(async ([src, txt]) => {
    if (txt != null) return txt;
    const p = ghAchar(g, src, de); if (!p || !g.files.has(p) || g.files.get(p) > GH_MAX_HTML) return '';
    try { return await (await ghArquivo(g, p)).text(); } catch { return ''; }
  }));
  const achadas = new Set();
  for (const t of textos) for (const m of t.matchAll(/["'`(]([^"'`()\s<>]+\.(?:png|jpe?g|gif|webp|avif|svg))(?:[?#][^"'`()\s]*)?["'`)]/gi)) {
    const p = ghAchar(g, m[1], de); if (p && g.files.has(p) && !g.usadas.has(p)) achadas.add(p);
  }
  g.soJs = [...achadas];
  // Quanto a página depende de JavaScript, que aqui não roda: o estilo vindo de um script (Tailwind pelo CDN) e o tamanho do código
  g.js = { estilo: scripts.some(([src]) => src && /cdn\.tailwindcss\.com|@tailwindcss\/browser/i.test(src)), peso: textos.reduce((n, t) => n + t.length, 0) };
}

/* Prévia interativa (js/interativo.js): a página montada COM scripts, só para rodar na caixa. A CSP dela deixa carregar
   imagem, CSS e fonte de https (como na importação) e barra o que faria o projeto agir: fetch, formulário, iframe, <base>. */
const GH_CSP_CAIXA = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline' https:; img-src data: blob: https:; font-src data: https:; media-src data: blob:; connect-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'";
const GH_MAX_MONTADA = 8 * 1024 * 1024;
// Texto de um script dentro da tag: "</script" a fecharia antes da hora, e "<!--" seguido de "<script" a faria não fechar
const ghTextoScript = t => { t = t.replace(/<\/(script)/gi, '<\\/$1'); return t.includes('<!--') ? t.replace(/<(script)/gi, '\\x3c$1') : t; };
const ghTipoJs = s => { const t = (s.getAttribute('type') || '').trim().toLowerCase(); return !t || t === 'module' || /^(text|application)\/(x-)?(java|ecma)script$/.test(t); };
// Tira os scripts do lugar e devolve os que vão rodar, na ordem em que rodariam: {texto, modulo}. Os de dados (JSON, modelos) ficam.
async function ghScripts(g, doc, path){
  const todos = [...doc.querySelectorAll('script')], rodam = todos.filter(s => ghTipoJs(s) && !s.hasAttribute('nomodule'));
  todos.forEach(s => { if (ghTipoJs(s) || /^(importmap|speculationrules)$/i.test(s.type)) s.remove(); else s.removeAttribute('src'); });
  const lidos = await Promise.all(rodam.map(async s => {
    const src = s.getAttribute('src'), modulo = /^\s*module\s*$/i.test(s.getAttribute('type') || '');
    let texto = s.textContent;
    if (src != null) {
      const p = ghAchar(g, src, path);
      if (!p) return void ghFalta(g, src, 'script externo bloqueado');
      if (!g.files.has(p)) return void ghFalta(g, src, 'não encontrado');
      if (g.files.get(p) > GH_MAX_ARQ) return void ghFalta(g, src, 'grande demais');
      try { texto = await (await ghArquivo(g, p)).text(); } catch (e) { return void ghFalta(g, src, e.message); }
    }
    if (modulo && /\bimport\s*(["'{*(]|[\w$]+\s*(,|from\b))|\bexport\s*(\*|\{[^}]*\}\s*from\b)/.test(texto)) return void ghFalta(g, src || 'módulo na página', 'módulo com import não roda');
    return {texto, modulo, depois: !modulo && src != null && s.hasAttribute('defer')};
  }));
  // defer roda depois dos scripts da página, como no navegador; os módulos o próprio navegador deixa para o fim
  return lidos.filter(Boolean).sort((a, b) => a.depois - b.depois);
}

// Monta o HTML de uma página com os recursos do repositório embutidos. Sem scripts, a não ser com {scripts: true}
async function ghMontar(g, path, {captura = false, scripts: comScripts = false} = {}){
  if ((g.files.get(path) || 0) > GH_MAX_HTML) throw new Error('arquivo grande demais');
  const doc = new DOMParser().parseFromString(await (await ghArquivo(g, path)).text(), 'text/html');
  // <object data="logo.svg"> com imagem vira <img> (antes era apagado e a imagem sumia)
  doc.querySelectorAll('object[data]').forEach(n => { if (!/\.(svg|png|jpe?g|gif|webp|avif)([?#]|$)/i.test(n.getAttribute('data'))) return;
    const i = doc.createElement('img'); i.setAttribute('src', n.getAttribute('data')); for (const a of ['width', 'height', 'class', 'style', 'id']) if (n.hasAttribute(a)) i.setAttribute(a, n.getAttribute(a)); n.replaceWith(i); });
  // iframes ficam, mas vazios: apagar mudava o layout e o que vinha abaixo subia de lugar
  doc.querySelectorAll('iframe, frame').forEach(n => { for (const a of ['src', 'srcdoc']) n.removeAttribute(a); });
  // Os scripts não rodam aqui: anota as imagens que eles citam para avisar as que só o JavaScript colocaria
  const tarefas = []; g.falhas = []; g.soJs = []; g.usadas = new Set();
  const rodam = comScripts ? await ghScripts(g, doc, path) : [];
  const scripts = [...doc.querySelectorAll('script')].map(s => s.getAttribute('src') ? [s.getAttribute('src'), null] : [null, s.textContent]);
  doc.querySelectorAll((comScripts ? '' : 'script, ') + 'noscript, object, embed, base, meta[http-equiv], link[rel~=import], link[rel~=modulepreload]').forEach(n => n.remove());
  // <template shadowrootmode> vira shadow DOM no iframe (o DOMParser não monta, então a limpeza não via o que tinha dentro)
  doc.querySelectorAll('template').forEach(t => { t.removeAttribute('shadowrootmode'); t.removeAttribute('shadowroot'); });
  if (!comScripts) doc.querySelectorAll('*').forEach(n => [...n.attributes].forEach(a => { if (/^on/i.test(a.name) || urlPerigosa(a.value)) n.removeAttribute(a.name); }));
  const embutir = async (v, p) => { g.usadas.add(p); const d = await ghDataUri(g, p); if (!d) ghFalta(g, v, g.files.has(p) ? 'não baixou' : 'não encontrado'); return d; };
  doc.querySelectorAll('link[rel~=stylesheet][href]').forEach(l => {
    const href = l.getAttribute('href'), p = ghAchar(g, href, path);
    if (!p) { if (/^\/\//.test(l.getAttribute('href'))) l.setAttribute('href', 'https:' + l.getAttribute('href')); return; }
    tarefas.push((async () => {
      let css = ''; try { if (g.files.has(p)) css = await ghCss(g, await (await ghArquivo(g, p)).text(), p); else ghFalta(g, href, 'CSS não encontrado'); } catch (e) { ghFalta(g, href, 'CSS: ' + e.message); }
      const st = doc.createElement('style'); st.textContent = css; l.replaceWith(st);
    })());
  });
  doc.querySelectorAll('style').forEach(st => tarefas.push((async () => { st.textContent = await ghCss(g, st.textContent, path); })()));
  doc.querySelectorAll('[style*="url("]').forEach(n => tarefas.push((async () => { n.setAttribute('style', await ghCss(g, n.getAttribute('style'), path)); })()));
  doc.querySelectorAll('picture').forEach(pic => {   // <img> sem src dentro de <picture>: usa a primeira <source>
    const img = pic.querySelector('img'), src = pic.querySelector('source[srcset]');
    if (img && !img.getAttribute('src') && src) img.setAttribute('srcset', src.getAttribute('srcset'));
  });
  doc.querySelectorAll('picture source').forEach(n => n.remove());
  doc.querySelectorAll('img, input[type=image], video[poster]').forEach(n => {
    // só com srcset (sem src): usa a primeira opção, senão a imagem vinha vazia
    if (n.tagName === 'IMG' && !n.getAttribute('src') && n.getAttribute('srcset')) n.setAttribute('src', n.getAttribute('srcset').split(',')[0].trim().split(/\s+/)[0]);
    n.removeAttribute('srcset'); n.removeAttribute('loading');
    const attr = n.tagName === 'VIDEO' ? 'poster' : 'src', v = n.getAttribute(attr) || '';
    if (/^\/\//.test(v)) return n.setAttribute(attr, 'https:' + v);
    const p = ghAchar(g, v, path); if (!p) return;
    tarefas.push((async () => n.setAttribute(attr, await embutir(v, p)))());
  });
  // <svg><image href="ceu/pedra.png"> (fundos e ilustrações desenhados em SVG)
  doc.querySelectorAll('svg image').forEach(n => {
    const v = n.getAttribute('href') || n.getAttribute('xlink:href') || '', p = ghAchar(g, v, path); if (!p) return;
    tarefas.push((async () => { n.removeAttribute('xlink:href'); n.setAttribute('href', await embutir(v, p)); })());
  });
  // <use href="icones.svg#casa"> aponta para outro arquivo, que o iframe não consegue abrir: traz o símbolo para a página
  const sprites = new Map(), defsSvg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
  doc.querySelectorAll('svg use').forEach(u => {
    const at = u.hasAttribute('href') ? 'href' : 'xlink:href', v = u.getAttribute(at) || '', [arq, id] = v.split('#');
    if (!arq || !id) return;
    const p = ghAchar(g, arq, path); if (!p || !g.files.has(p)) return void ghFalta(g, v, 'sprite não encontrado');
    if (!sprites.has(p)) sprites.set(p, ghArquivo(g, p).then(r => r.text()).then(t => new DOMParser().parseFromString(t, 'image/svg+xml')).catch(() => null));
    tarefas.push(sprites.get(p).then(sd => {
      const alvo = sd && [...sd.querySelectorAll('[id]')].find(n => n.id === id); if (!alvo) return void ghFalta(g, v, 'símbolo não encontrado');
      const novoId = 'gh-' + (p + '-' + id).replace(/[^\w-]/g, '_');
      if (!defsSvg.querySelector('#' + CSS.escape(novoId))) { const c = doc.importNode(alvo, true); c.id = novoId; c.querySelectorAll('script, foreignObject').forEach(n => n.remove()); defsSvg.appendChild(c); }
      u.removeAttribute('xlink:href'); u.setAttribute('href', '#' + novoId);
    }));
  });
  await Promise.all(tarefas);
  if (!comScripts) await ghImagensDoJs(g, scripts, path);
  if (defsSvg.childNodes.length) {
    [defsSvg, ...defsSvg.querySelectorAll('*')].forEach(n => [...n.attributes].forEach(a => { if (/^on/i.test(a.name) || urlPerigosa(a.value)) n.removeAttribute(a.name); }));
    defsSvg.setAttribute('style', 'position:absolute;width:0;height:0;overflow:hidden'); defsSvg.setAttribute('aria-hidden', 'true'); doc.body.prepend(defsSvg);
  }
  // a captura entra como arquivo do próprio site (a CSP do Studio, herdada pelo srcdoc, não deixa usar eval)
  if (captura) { const sc = doc.createElement('script'); sc.src = 'captura.js'; doc.body.append(sc); }
  if (comScripts) {
    const novo = (texto, modulo) => { const s = doc.createElement('script'); if (modulo) s.type = 'module'; s.textContent = ghTextoScript(texto); return s; };
    const csp = doc.createElement('meta'); csp.setAttribute('http-equiv', 'Content-Security-Policy'); csp.setAttribute('content', GH_CSP_CAIXA);
    // sem a barra de rolagem, que no Windows tira 15 px: a tela capturada sai com a largura escolhida
    const st = doc.createElement('style'); st.textContent = 'html{scrollbar-width:none}';
    doc.head.prepend(csp, novo(textoDaPonte()), st);   // a CSP vale para tudo que vem depois dela: tem de ser a primeira
    doc.body.append(...rodam.map(r => novo(r.texto, r.modulo)));
  }
  const html = '<!doctype html>' + doc.documentElement.outerHTML;   // o que não veio fica em g.falhas
  if (comScripts && html.length > GH_MAX_MONTADA) throw new Error('Esta página passa de 8 MB montada e não abre no modo interativo.');
  return html;
}

// Renderiza num iframe invisível (1440 px, como o importador de linha de comando) e captura
async function ghCapturar(g, path){
  const html = await ghMontar(g, path, {captura: true});
  const f = document.createElement('iframe');
  f.setAttribute('sandbox', 'allow-same-origin allow-scripts');   // os scripts da página já foram removidos; só roda a captura
  f.style.cssText = 'position:fixed;left:-20000px;top:0;width:1440px;height:900px;border:0;pointer-events:none';
  document.body.appendChild(f);
  try {
    await new Promise((ok, falha) => { f.onload = ok; f.onerror = () => falha(new Error('não consegui montar a página')); f.srcdoc = html; });
    const w = f.contentWindow, d = f.contentDocument, espera = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
    await espera(Promise.all([...d.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }))), 6000);
    await espera(d.fonts?.ready, 3000);
    if (typeof w.capturaPagina !== 'function') throw new Error('não consegui montar a página');
    const data = JSON.parse(w.capturaPagina({baixar: false}));
    data.url = `https://github.com/${g.o}/${g.r}/blob/${g.ref}/${path}`;
    data.falhas = [...new Set(g.falhas)]; data.soJs = g.soJs; data.js = g.js;
    return data;
  } finally { f.remove(); }
}

/* ---------- Interface ---------- */
const ghSt = t => { const e = $('#ghStatus'); if (e) e.innerHTML = t; };
function showGithub(){
  let lembrado = ''; try { lembrado = localStorage.getItem(GH.tokKey) || ''; } catch {}
  const u = GH.ultimo || {};
  $('#mbox').innerHTML = `<div class="mtopo"><b>Importar do GitHub</b><button data-act="close">Fechar</button></div>
    <p class="lead">Cada página .html do repositório pode virar uma tela para editar.</p>
    <ol class="passos">
      <li><h3>Escolha o repositório</h3>
        <div class="linha"><label class="campo cresce"><span>Link do GitHub ou dono/repositório</span><input id="ghRepo" placeholder="dono/repositorio" aria-describedby="ghStatus" autocomplete="off" spellcheck="false" autocapitalize="off" value="${esc(u.repo || '')}"></label>
          <button class="pri" data-act="ghlist">Buscar páginas</button></div>
        <details class="mais" id="ghMais"${lembrado || u.ref ? ' open' : ''}><summary>Repositório privado ou outra branch</summary>
          <div class="linha"><label class="campo cresce"><span>Branch</span><input id="ghRef" placeholder="Vazio = a principal" autocomplete="off" spellcheck="false" value="${esc(u.ref || '')}"></label>
            <label class="campo cresce"><span>Token de acesso</span><input id="ghTok" type="password" autocomplete="off" placeholder="Só para repositório privado"></label></div>
          <label class="g marca"><input type="checkbox" id="ghLembrar"${lembrado ? ' checked' : ''}> Lembrar o token neste navegador</label>
          <p class="hint">Crie um token só para esse repositório, com a permissão <b>Contents: Read-only</b>, em <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">github.com/settings/personal-access-tokens</a>. Ele vai só para o GitHub, nunca para o projeto nem para o HTML exportado.</p>
        </details></li>
    </ol>
    <div id="ghStatus" class="hint" role="status" aria-live="polite"></div>
    <div id="ghOut"></div>`;
  $('#ghTok').value = lembrado;   // pela propriedade, não no HTML: um CSS de fora não consegue ler o valor de um atributo
  // prevenção de erro: avisa na hora, enquanto digita, em vez de só depois de clicar
  const rp = $('#ghRepo');
  rp.addEventListener('input', () => {
    const v = rp.value.trim(), ok = !v || !!ghParse(v);
    rp.setAttribute('aria-invalid', ok ? 'false' : 'true');
    ghSt(ok ? '' : 'Informe o repositório como <code>dono/repositorio</code> ou o link do GitHub.');
  });
  $('#modal').classList.add('on');
}
async function ghListar(){
  if (GH.busy) return;
  const alvo = ghParse($('#ghRepo').value);
  if (!alvo) return ghSt('Informe o repositório como <code>dono/repositorio</code> ou o link do GitHub.');
  const tok = $('#ghTok').value.trim(), campo = $('#ghRef').value.trim();
  try { $('#ghLembrar').checked && tok ? localStorage.setItem(GH.tokKey, tok) : localStorage.removeItem(GH.tokKey); } catch {}
  GH.ultimo = {repo: $('#ghRepo').value.trim(), ref: $('#ghRef').value.trim()};
  GH.g = {o: alvo.o, r: alvo.r, ref: '', tok, files: new Map(), cache: new Map(), pages: []};
  GH.busy = true; $('#ghOut').innerHTML = ''; ghSt('Buscando o repositório…');
  try {
    const g = GH.g, info = await (await ghApi(`/repos/${g.o}/${g.r}`)).json();
    let dir = alvo.dir;
    if (campo) g.ref = campo;   // o campo Branch vale mais que o link
    else if (alvo.pr) {
      // Pull request: lê pelo commit do PR, que o GitHub guarda mesmo depois de a branch ser apagada (e serve para PR de fork)
      let pr; try { pr = await (await ghApi(`/repos/${g.o}/${g.r}/pulls/${alvo.pr}`)).json(); }
      catch (e) { throw e.status === 404 ? new Error(`Pull request #${alvo.pr} não encontrado.`) : e; }
      g.ref = pr.head.sha; g.rotulo = `PR #${alvo.pr}, ${pr.head.ref}`;
    } else if (alvo.ref && alvo.dir) {
      // ".../tree/feat/x/pasta": a branch pode ser "feat" ou "feat/x". Pergunta ao GitHub quais branches começam assim e fica com a mais comprida que casa.
      const inteiro = alvo.ref + '/' + alvo.dir;
      let refs = []; try { refs = await (await ghApi(`/repos/${g.o}/${g.r}/git/matching-refs/heads/${ghEnc(alvo.ref)}`)).json(); } catch {}
      const achada = (Array.isArray(refs) ? refs : []).map(x => String(x.ref || '').replace(/^refs\/heads\//, ''))
        .filter(n => n && (inteiro === n || inteiro.startsWith(n + '/'))).sort((a, b) => b.length - a.length)[0];
      g.ref = achada || alvo.ref;
      if (achada) dir = inteiro.slice(achada.length + 1);
    } else g.ref = alvo.ref || info.default_branch;
    let arv; try { arv = await (await ghApi(`/repos/${g.o}/${g.r}/git/trees/${encodeURIComponent(g.ref)}?recursive=1`)).json(); }
    catch (e) { throw e.status === 404 ? new Error(`Branch "${g.ref}" não encontrada.`) : e.status === 409 ? new Error('O repositório está vazio.') : e; }
    arv.tree.filter(t => t.type === 'blob').forEach(t => g.files.set(t.path, t.size || 0));
    const prefixo = dir ? dir.replace(/\/+$/, '') + '/' : '';
    g.pages = [...g.files].filter(([p]) => /\.html?$/i.test(p) && p.startsWith(prefixo) && !/(^|\/)(node_modules|vendor|coverage|\.git|\.github)\//.test(p))
      .map(([p, size]) => ({p, size}))
      .sort((a, b) => (a.p.split('/').length - b.p.split('/').length) || a.p.localeCompare(b.p));
    if (!g.pages.length) { ghSt('Nenhuma página .html neste repositório. Se ele monta as telas com JavaScript, use o importador de linha de comando (<code>node cli/importella.js</code>).'); return; }
    const marcadas = g.pages.slice(0, GH_MAX_PAGINAS);
    $('#ghOut').innerHTML = `<ol class="passos" start="2" style="counter-reset:passo 1">
      <li><h3>Marque as páginas que você quer</h3>
        <div class="ghlist">${g.pages.map(({p, size}) =>
      `<label class="ghrow"><input type="checkbox" data-p="${esc(p)}"${marcadas.some(m => m.p === p) ? ' checked' : ''}> <span title="${esc(p)}">${esc(p)}</span> <small>${Math.max(1, Math.round(size / 1024))} KB</small></label>`).join('')}</div>
      </li>
      <li><h3>Escolha como trazer</h3>
        <div class="escolhas">
          <button class="escolha" data-act="ghimport"><b>Importar as marcadas</b><span>Mais rápido. Cada página marcada vira uma tela, do jeito que ela abre, sem o JavaScript</span></button>
          ${interativoFalta() ? '' : '<button class="escolha" data-act="ghinterativo"><b>Navegar e capturar</b><span>Abre a primeira página marcada aqui dentro, funcionando. Você clica, abre menus e captura cada tela que quiser</span></button>'}
        </div>
        ${interativoFalta() ? `<p class="hint">${esc(interativoFalta())}</p>` : '<div id="ghAviso"></div>'}
        <p class="hint">Site feito com React, Vue ou parecido costuma vir vazio por aqui. Se ele estiver publicado, use Importar → Por link.</p></li></ol>`;
    ghSt(`${g.pages.length} página(s) em <b>${esc(g.o)}/${esc(g.r)}</b> (${esc(g.rotulo || g.ref)})` + (arv.truncated ? '. O repositório é grande demais e a lista pode estar incompleta' : '') + (g.pages.length > GH_MAX_PAGINAS ? `. Só as ${GH_MAX_PAGINAS} primeiras vêm marcadas` : '') + '.');
  } catch (e) { ghSt(esc(e.message)); if ([401, 403, 404].includes(e.status)) $('#ghMais')?.setAttribute('open', ''); }   // pode ser privado: mostra onde vai o token
  finally { GH.busy = false; }
}
async function ghImportar(){
  if (GH.busy || !GH.g) return;
  const g = GH.g, caminhos = [...document.querySelectorAll('#ghOut input[data-p]:checked')].map(i => i.dataset.p);
  if (!caminhos.length) return toast('Marque ao menos uma página.');
  GH.busy = true; const novas = [], avisos = [], nRepo = (project.imagensRepo || []).length;
  try {
    for (let i = 0; i < caminhos.length; i++) {
      const p = caminhos[i]; ghSt(`Importando ${i + 1}/${caminhos.length}: ${esc(p)}…`);
      try {
        const cap = await ghCapturar(g, p), s = capturaParaTela(cap, `${g.r} · ${p}`);
        if (cap.limite) avisos.push(`${p}: a página tem mais elementos do que a captura guarda (3000); o fim dela pode faltar.`);
        if (cap.falhas?.length) avisos.push(`${p}: ${cap.falhas.length} recurso(s) não carregaram (a tela pode vir sem estilo ou imagem): ${cap.falhas.slice(0, 4).join('; ')}${cap.falhas.length > 4 ? '…' : ''}`);
        if (cap.soJs?.length) {   // não dá para saber onde entram: ficam guardadas em Componentes → Imagens do repositório
          const nao = [];
          for (const q of cap.soJs) { const d = await ghDataUri(g, q); if (d) await guardarImagemRepo(q, d); else nao.push(q); }
          avisos.push(`${p}: ${cap.soJs.length} imagem(ns) só aparecem pelo JavaScript da página (galeria, carrossel, foto que troca), que a importação pelo GitHub não roda: ${cap.soJs.slice(0, 4).join('; ')}${cap.soJs.length > 4 ? '…' : ''}. ` +
            (cap.soJs.length > nao.length ? 'Elas estão na aba Componentes → Imagens do repositório: arraste para a tela onde quiser.' : '') + (nao.length ? ` Não consegui baixar: ${nao.join('; ')}.` : ''));
        }
        if (s && s.els.length && cap.js) {   // veio alguma coisa, mas não a tela que a pessoa vê no navegador
          const saida = 'Para trazê-la como aparece no navegador, use Importar → Navegar e capturar ou, se ela estiver publicada, Importar → Por link. Também serve o importador de linha de comando.';
          if (cap.js.estilo) avisos.push(`${p}: o visual desta página vem do Tailwind carregado por um script, que a importação pelo GitHub não roda: ela veio sem o estilo. ${saida}`);
          if (cap.js.peso > GH_JS_PESADO) avisos.push(`${p}: esta página tem muito JavaScript (${Math.round(cap.js.peso / 1000)} KB) e provavelmente monta as telas com ele; a importação pelo GitHub não roda JavaScript, então o que veio pode estar incompleto.${cap.js.estilo ? '' : ' ' + saida}`);
        }
        if (!s || !s.els.length) avisos.push(`${p}: sem conteúdo visível (provavelmente monta a tela com JavaScript); não importada.`);
        else {
          s.origem = {url: cap.url, repo: ghRepoId(g), caminho: p};
          guardarOriginal(s); project.screens.push(s); novas.push(s);
          for (const x of await conferirTela(s)) if (x.tipo !== 'local') avisos.push(`${p}: ${fraseFalta(x)}`);
          const resto = imagensFaltando(s);   // rede de segurança: endereço que ficou apontando para fora do projeto
          if (resto.length) avisos.push(`${p}: ${resto.length} imagem(ns) ficaram com endereço que só existe no repositório: ${resto.slice(0, 4).join('; ')}.`);
        }
      } catch (e) { avisos.push(`${p}: ${e.message}`); }
    }
  } finally { GH.busy = false; }
  const {ligados} = novas.length ? ligarLinks(project.screens, resolverGithub(g)) : {ligados: 0};
  const ligou = ligados ? `; ${ligados} elemento(s) ligado(s) a outra tela` : '';
  if (novas.length) { ensureFonts(); go(novas[0].id); commit(); }
  else if ((project.imagensRepo || []).length !== nRepo) { commit(); renderImagensRepo(); }
  if (!avisos.length) { $('#modal').classList.remove('on'); return toast(`${novas.length} tela(s) importada(s) do GitHub${ligou}`); }
  ghSt(`<b>${novas.length} tela(s) importada(s)${ligou}.</b><ul class="avisos">` + avisos.map(a => '<li>⚠ ' + esc(a) + '</li>').join('') + '</ul>');
  $('#ghStatus')?.scrollIntoView({block: 'nearest'});
}
