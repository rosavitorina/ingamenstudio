/* =====================================================================
   VÍNCULOS (issue #24): links das páginas importadas viram "Ao clicar, ir para" entre telas, só quando o destino é
   único. Nada aqui inventa vínculo: sem certeza, o elemento fica sem vínculo e guarda o motivo (p.linkSem), que o
   Inspetor mostra.
   ===================================================================== */
const VINCULO_MAX = 2048;

// Endereço de página sem o que não muda a página: âncora, index.html, .html, a barra do fim e parâmetro de rastreio.
// A query fica (em ordem): produto.php?id=2 e ?id=3 são páginas diferentes.
const RASTREIO = /^(utm_|fbclid$|gclid$|msclkid$|mc_cid$|mc_eid$)/i;
function normalizarUrl(u){
  let p = u.pathname.replace(/\/index\.html?$/i, '/').replace(/\.html?$/i, '');
  if (p.length > 1) p = p.replace(/\/+$/, '');
  const q = [...u.searchParams].filter(([k]) => !RASTREIO.test(k)).sort(([a, x], [b, y]) => a < b ? -1 : a > b ? 1 : x < y ? -1 : x > y ? 1 : 0);
  return (u.protocol === 'file:' ? 'file://' + u.host : u.origin) + p + (q.length ? '?' + new URLSearchParams(q) : '');
}
const hostDe = o => { try { return new URL(o.raiz || o.url).host; } catch { return ''; } };
// Destino de um href de página publicada (link, favorito, CLI). Nunca lança: base ruim de um .json feito à mão dá "esquema".
function destinoDoLink(href, origem){
  href = String(href ?? '').trim();
  if (!href || href.length > VINCULO_MAX) return {destino: null, motivo: 'tamanho'};
  // "#/contato" e "#!/sobre" são rotas de app montadas por JavaScript, não âncoras: tirar o hash ligaria à página inicial
  if (/#[!\/]/.test(href)) return {destino: null, motivo: 'rota'};
  if (href.startsWith('#')) return {destino: null, motivo: 'mesma-pagina'};
  if (urlPerigosa(href)) return {destino: null, motivo: 'esquema'};
  let u;
  try { u = new URL(href, origem?.base || origem?.url); }   // base: o <base href> da página, que vale também para o link absoluto
  catch { return {destino: null, motivo: 'esquema'}; }
  if (!/^(https?|file):$/.test(u.protocol)) return {destino: null, motivo: 'esquema'};
  return {destino: normalizarUrl(u)};
}
// Chave da tela no mapa: no GitHub, repositório + ref + caminho (dois repositórios com sobre.html não se misturam)
function chaveDaOrigem(o){
  if (!o) return null;
  if (o.repo && o.caminho) return 'gh:' + o.repo + ':' + o.caminho;
  if (/#[!\/]/.test(o.url)) return null;   // tela de rota por hash (#/contato): tirar o hash a confundiria com a página inicial
  try { return normalizarUrl(new URL(o.url)); } catch { return null; }
}
// Tela do GitHub só o ghImportar sabe resolver (precisa da lista de arquivos do repositório): aqui é "não sei"
const resolverPadrao = o => o.repo ? null : href => destinoDoLink(href, o);

/* Liga os elementos com p.href das telas dadas. resolverDe(origem) devolve um resolvedor href -> {destino, motivo?}, ou
   null ("não sei": a tela fica como está). O vínculo escolhido à mão nunca muda; o automático é refeito a cada chamada,
   para ir para a tela certa quando ela aparece (ex.: a versão de Celular de uma página importada depois). */
function ligarLinks(telas = project.screens, resolverDe = resolverPadrao){
  const estaticas = new Map(), estados = new Map(), porId = new Map(telas.map(t => [t.id, t]));
  const juntar = (m, k, t) => m.set(k, [...(m.get(k) || []), t]);
  for (const t of telas) { const k = chaveDaOrigem(t.origem); if (k) juntar(t.origem.estado ? estados : estaticas, k, t); }
  // a página pode ter várias telas (Computador e Celular, ou importada duas vezes): vale a única com a largura da tela
  // de onde sai o link; um estado da prévia interativa só vale quando a página não tem tela estática
  const escolher = (k, de) => {
    const lista = estaticas.get(k) || estados.get(k); if (!lista) return null;
    if (lista.length === 1) return lista[0].id;
    const mesma = lista.filter(t => t.w === de.w);
    return mesma.length === 1 ? mesma[0].id : 'ambiguo';
  };
  const res = {ligados: 0, semDestino: 0, ambiguos: 0, mesmaPagina: 0};
  const marcar = (p, motivo) => { p.linkSem = motivo; if (p.link && !porId.has(p.link)) p.link = '';
    res[motivo === 'mesma' ? 'mesmaPagina' : motivo === 'ambiguo' ? 'ambiguos' : 'semDestino']++; };
  // peça mesclada: só o elemento mesclado navega (a exportação olha o nível de cima), e só se todas as peças visíveis vão ao mesmo lugar
  const hrefDe = el => el.kind !== 'merge' ? el.p?.href : (h => h.length && h.every(x => x && x === h[0]) ? h[0] : '')((el.parts || []).filter(c => !c.hidden).map(c => c.p?.href));
  for (const t of telas) {
    if (!t.origem) continue;
    const resolver = resolverDe(t.origem); if (!resolver) continue;
    for (const el of t.els || []) {
      const p = el.p, href = hrefDe(el); if (!p || !href || p.linkManual) continue;
      const atual = p.link && porId.has(p.link) ? p.link : '';
      const {destino, motivo} = resolver(href) || {};
      const alvo = destino ? escolher(destino, t) : null;
      if (alvo && alvo !== 'ambiguo') {
        if (alvo === t.id) { p.link = ''; marcar(p, 'mesma'); continue; }   // um vínculo automático antigo para outra tela não vale mais
        if (p.link !== alvo) res.ligados++;   // o aviso soma só o que mudou
        p.link = alvo; delete p.linkSem; continue;
      }
      if (atual) { delete p.linkSem; continue; }   // sem destino melhor, o vínculo automático que já leva a uma tela fica
      if (!destino) { marcar(p, motivo === 'mesma-pagina' ? 'mesma' : motivo === 'ambiguo' ? 'ambiguo' : motivo === 'rota' ? 'rota' : motivo === 'esquema' || motivo === 'fora' ? 'fora' : 'nenhuma'); continue; }
      if (alvo === 'ambiguo') { marcar(p, 'ambiguo'); continue; }
      marcar(p, /^https?:/.test(destino) && hostDe(t.origem) && new URL(destino).host !== hostDe(t.origem) ? 'fora' : 'nenhuma');
    }
  }
  return res;
}
