// Issue #24: links internos de páginas importadas viram vínculos entre telas, só quando o destino é único.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio } from './helpers/estudio.js';

function caso(nome, fn){
  test(nome, async () => {
    const { browser, page, erros } = await abrirEstudio();
    try { await fn(page); assert.deepEqual(erros, []); } finally { await browser.close(); }
  });
}
const O = { url: 'https://site.teste/pasta/index.html', raiz: 'https://site.teste/' };

caso('destinoDoLink normaliza caminhos relativos, pastas, extensão, query e âncora', async page => {
  const r = await page.evaluate(o => Object.fromEntries(['sobre.html', '../contato.html#form', '/', './', 'sobre/', 'sobre/index.html', 'sobre', 'sobre.htm', 'sobre?utm_source=x&fbclid=1']
    .map(h => [h, destinoDoLink(h, o).destino])), O);
  assert.equal(r['sobre.html'], 'https://site.teste/pasta/sobre');
  assert.equal(r['../contato.html#form'], 'https://site.teste/contato');
  assert.equal(r['/'], 'https://site.teste/');
  assert.equal(r['./'], 'https://site.teste/pasta');
  for (const h of ['sobre/', 'sobre/index.html', 'sobre', 'sobre.htm', 'sobre?utm_source=x&fbclid=1']) assert.equal(r[h], 'https://site.teste/pasta/sobre', h + ' (parâmetro de rastreio não conta)');
  assert.equal(await page.evaluate(o => chaveDaOrigem(o), O), 'https://site.teste/pasta', 'a página aponta para si mesma com ./');
});

caso('destinoDoLink: âncora, esquema e tamanho dão destino nulo com o motivo, e nunca lança', async page => {
  const r = await page.evaluate(o => ({
    ancora: destinoDoLink('#topo', o), mail: destinoDoLink('mailto:a@b.c', o).motivo, js: destinoDoLink('javascript:alert(1)', o).motivo,
    tab: destinoDoLink('java\tscript:x', o).motivo, data: destinoDoLink('data:text/html,x', o).motivo,
    vazio: destinoDoLink('', o).motivo, longo: destinoDoLink('a'.repeat(2049), o).motivo, ruim: destinoDoLink('sobre.html', { url: 'não é url' }) }), O);
  assert.deepEqual(r.ancora, { destino: null, motivo: 'mesma-pagina' });
  assert.deepEqual([r.mail, r.js, r.tab, r.data], ['esquema', 'esquema', 'esquema', 'esquema']);
  assert.deepEqual([r.vazio, r.longo], ['tamanho', 'tamanho']);
  assert.deepEqual(r.ruim, { destino: null, motivo: 'esquema' });
});

// telas de mentira: só o que ligarLinks lê
const montar = page => page.evaluate(() => {
  window.T = (id, url, extra = {}) => ({ id, name: id, w: 100, h: 100, fill: {}, origem: { url, raiz: 'https://site.teste/' }, els: [], ...extra });
  window.L = (id, href, p = {}) => ({ id, kind: 'text', p: { href, link: '', ...p } });
});

caso('ligarLinks: só liga com destino único; marca o motivo quando não liga', async page => {
  await montar(page);
  const r = await page.evaluate(() => {
    const A = T('A', 'https://site.teste/', { els: [L('a1', '/sobre.html'), L('a2', '/nao-importada.html')] }), B = T('B', 'https://site.teste/sobre'), C = T('C', 'https://site.teste/sobre/');
    const res = ligarLinks([A, B, C]);
    return { res, links: A.els.map(e => e.p.link), sem: A.els.map(e => e.p.linkSem) };
  });
  assert.deepEqual(r.res, { ligados: 0, semDestino: 1, ambiguos: 1, mesmaPagina: 0 });
  assert.deepEqual(r.links, ['', '']);
  assert.deepEqual(r.sem, ['ambiguo', 'nenhuma']);
});

caso('ligarLinks: sem a tela repetida, liga; estado da prévia interativa não entra no mapa', async page => {
  await montar(page);
  const r = await page.evaluate(() => {
    const A = T('A', 'https://site.teste/', { els: [L('a1', '/sobre.html', { linkSem: 'nenhuma' })] }), B = T('B', 'https://site.teste/sobre');
    const C = T('C', 'https://site.teste/sobre'); C.origem.estado = 1;
    const res = ligarLinks([A, B, C]);
    return { res, link: A.els[0].p.link, sem: A.els[0].p.linkSem };
  });
  assert.equal(r.res.ligados, 1); assert.equal(r.link, 'B'); assert.equal(r.sem, undefined, 'ligou: o motivo sai');
});

caso('ligarLinks não muda o vínculo escolhido à mão; o automático é refeito; vínculo para tela apagada é religado', async page => {
  await montar(page);
  const r = await page.evaluate(() => {
    const B = T('B', 'https://site.teste/sobre'), D = T('D', 'https://site.teste/outra');
    const A = T('A', 'https://site.teste/', { els: [L('a1', '/sobre.html', { link: 'D' }), L('a2', '/sobre.html', { linkManual: true }), L('a3', '/sobre.html', { link: 'apagada' }), L('a4', '/sobre.html', { link: 'D', linkManual: true })] });
    ligarLinks([A, B, D]); return A.els.map(e => e.p.link);
  });
  assert.deepEqual(r, ['B', '', 'B', 'D']);
});

caso('mesma página em Computador e Celular: cada tela liga com a da mesma largura, em qualquer ordem de importação', async page => {
  await montar(page);
  const r = await page.evaluate(() => {
    const tela = (id, url, w, els = []) => ({ ...T(id, url, { els }), w });
    const rodar = ordem => {
      const telas = [];
      for (const [id, url, w] of ordem) { telas.push(tela(id, url, w, [L(id + '-l', url.endsWith('sobre') ? '/' : '/sobre.html')])); ligarLinks(telas); }
      return Object.fromEntries(telas.map(t => [t.id, t.els[0].p.link || t.els[0].p.linkSem]));
    };
    const I1 = ['I1280', 'https://site.teste/', 1280], S1 = ['S1280', 'https://site.teste/sobre', 1280], I3 = ['I390', 'https://site.teste/', 390], S3 = ['S390', 'https://site.teste/sobre', 390];
    return [rodar([I1, S1, I3, S3]), rodar([S3, I3, S1, I1]), rodar([I3, S1, S3, I1])];
  });
  for (const x of r) assert.deepEqual(x, { I1280: 'S1280', S1280: 'I1280', I390: 'S390', S390: 'I390' });
});


caso('link para a própria página não liga e conta como mesma página', async page => {
  await montar(page);
  const r = await page.evaluate(() => { const A = T('A', 'https://site.teste/', { els: [L('a1', '/'), L('a2', '#topo')] }); return { res: ligarLinks([A]), sem: A.els.map(e => e.p.linkSem) }; });
  assert.deepEqual(r.res, { ligados: 0, semDestino: 0, ambiguos: 0, mesmaPagina: 2 });
  assert.deepEqual(r.sem, ['mesma', 'mesma']);
});

caso('"não sei": resolvedor nulo deixa a tela como está; tela do GitHub não liga por URL com tela de link', async page => {
  await montar(page);
  const r = await page.evaluate(() => {
    const A = T('A', 'https://site.teste/', { els: [L('a1', '/sobre.html', { linkSem: 'ambiguo' })] }), B = T('B', 'https://site.teste/sobre');
    const resA = ligarLinks([A, B], o => o === A.origem ? null : resolverPadrao(o));
    const G = { id: 'G', name: 'G', origem: { url: 'https://github.com/o/r/blob/main/index.html', repo: 'o/r@main', caminho: 'index.html' }, els: [L('g1', 'sobre.html')] };
    const P = T('P', 'https://github.com/o/r/blob/main/sobre');
    const resG = ligarLinks([G, P]);
    return { resA, a: [A.els[0].p.link, A.els[0].p.linkSem], g: [G.els[0].p.link, G.els[0].p.linkSem], resG };
  });
  assert.deepEqual(r.a, ['', 'ambiguo']);
  assert.deepEqual(r.g, ['', undefined], 'o resolvedor padrão não sabe resolver tela do GitHub');
  assert.equal(r.resG.ligados, 0);
});

caso('dois repositórios com sobre.html não se misturam', async page => {
  await montar(page);
  const r = await page.evaluate(() => {
    const gh = (id, repo, caminho, els = []) => ({ id, name: id, origem: { url: 'https://github.com/' + repo, repo, caminho }, els });
    const A = gh('A', 'dono/a@main', 'index.html', [L('a1', 'sobre.html')]), SA = gh('SA', 'dono/a@main', 'sobre.html'), SB = gh('SB', 'dono/b@main', 'sobre.html');
    const resolverDe = o => href => ({ destino: 'gh:' + o.repo + ':sobre.html' });
    ligarLinks([A, SB, SA], resolverDe); return A.els[0].p.link;
  });
  assert.equal(r, 'SA');
});

caso('mesclado de uma peça com link liga o mesclado; elemento sem href e tela sem origem são ignorados', async page => {
  await montar(page);
  const r = await page.evaluate(() => {
    const B = T('B', 'https://site.teste/sobre');
    const A = T('A', 'https://site.teste/', { els: [{ id: 'm', kind: 'merge', p: {}, parts: [L('p1', '/sobre.html')] }, { id: 'x', kind: 'box', p: { link: '' } }] });
    const S = { id: 'S', name: 'S', els: [L('s1', '/sobre.html')] };
    const res = ligarLinks([A, B, S]); if (A.els[0].p.link !== 'B') throw new Error('o mesclado não ligou: ' + A.els[0].p.link);
    return { res, peca: A.els[0].parts[0].p.link, semOrigem: S.els[0].p.link };
  });
  assert.equal(r.peca, '', 'a peça não liga: quem navega é o elemento mesclado'); assert.equal(r.semOrigem, ''); assert.equal(r.res.ligados, 1);
});

caso('capturaParaTela: tira o href perigoso, mantém o comum e o mailto, apaga vínculo que veio pronto e grava a origem', async page => {
  const r = await page.evaluate(() => {
    const s = capturaParaTela({ editorTelasCaptura: 1, url: 'https://site.teste/a', screen: { name: 'x', w: 400, h: 300, fill: {}, els: [
      { kind: 'image', x: 0, y: 0, w: 10, h: 10, p: { src: '', href: 'x.html', link: 'forjado', linkManual: true, linkSem: 'mesma' } },
      { kind: 'text', x: 0, y: 0, w: 10, h: 10, p: { text: 't', href: 'javascript:void(0)' } },
      { kind: 'text', x: 0, y: 0, w: 10, h: 10, p: { text: 'm', href: 'mailto:a@b.c' } } ] } });
    project.screens.push(s); const res = ligarLinks();
    return { hrefs: s.els.map(e => e.p.href), img: [s.els[0].p.link, s.els[0].p.linkManual], origem: s.origem, mail: s.els[2].p.linkSem, res };
  });
  assert.deepEqual(r.hrefs, ['x.html', undefined, 'mailto:a@b.c']);
  assert.deepEqual(r.img, ['', undefined]);
  assert.deepEqual(r.origem, { url: 'https://site.teste/a', raiz: 'https://site.teste/' });
  assert.equal(r.mail, 'fora', 'mailto fica guardado, não liga e diz que é para fora do projeto');
});

caso('duplicar a tela: a cópia leva o original e fica sem origem, fora dos vínculos automáticos (guarda: a main não tem origem)', async page => {
  const r = await page.evaluate(() => {
    importCapture({ editorTelasCaptura: 1, url: 'https://site.teste/', screen: { name: 'x', w: 400, h: 300, fill: {}, els: [{ kind: 'box', x: 0, y: 0, w: 10, h: 10, p: {} }] } });
    const s = scr(); renderScreens(); document.querySelector(`#pane-screens [data-sid="${s.id}"] [data-sa="dup"]`).click();
    const c = scr(); return { original: !!c.original, origem: c.origem };
  });
  assert.deepEqual(r, { original: true, origem: undefined });
});

caso('projeto antigo sem origem nem href abre e não liga nada', async page => {
  await page.setInputFiles('#fileOpen', { name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ name: 'V', screens: [{ id: 't1', name: 'T', w: 400, h: 300, fill: { type: 'solid', c1: '#fff' }, els: [{ id: 'e1', kind: 'box', x: 0, y: 0, w: 10, h: 10, p: {} }] }] })) });
  await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('Projeto aberto'));
  assert.deepEqual(await page.evaluate(() => ligarLinks()), { ligados: 0, semDestino: 0, ambiguos: 0, mesmaPagina: 0 });
});

caso('origem, linkSem e linkManual estranhos num .json saem na abertura', async page => {
  await page.setInputFiles('#fileOpen', { name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ name: 'V', screens: [{ id: 't1', name: 'T', w: 400, h: 300, fill: { type: 'solid', c1: '#fff' },
    origem: { url: 'https://a.teste/', repo: 5, extra: '<b>', estado: 'x' }, els: [{ id: 'e1', kind: 'box', x: 0, y: 0, w: 10, h: 10, p: { href: 'javascript:alert(1)', linkSem: '<img>', linkManual: 'sim' } }] }] })) });
  await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('Projeto aberto'));
  const r = await page.evaluate(() => ({ origem: scr().origem, p: [scr().els[0].p.href, scr().els[0].p.linkSem, scr().els[0].p.linkManual] }));
  assert.deepEqual(r.origem, { url: 'https://a.teste/' });
  assert.deepEqual(r.p, [undefined, undefined, undefined]);
});

caso('a query faz parte da página: produto?id=2 e produto?id=3 não ligam com produto?id=1', async page => {
  await montar(page);
  const r = await page.evaluate(() => {
    const L1 = T('L1', 'https://loja.teste/', { els: [L('a', 'produto.php?id=2'), L('b', 'produto.php?id=3'), L('c', 'produto.php?b=2&a=1'), L('d', '?p=contato')] });
    L1.origem.raiz = 'https://loja.teste/';
    const P1 = T('P1', 'https://loja.teste/produto.php?id=1'), P3 = T('P3', 'https://loja.teste/produto.php?id=3'), P4 = T('P4', 'https://loja.teste/produto.php?a=1&b=2');
    const C = T('C', 'https://loja.teste/?p=contato');
    ligarLinks([L1, P1, P3, P4, C]); return L1.els.map(e => [e.p.link, e.p.linkSem]);
  });
  assert.deepEqual(r, [['', 'nenhuma'], ['P3', undefined], ['P4', undefined], ['C', undefined]], 'a ordem dos parâmetros não importa');
});

caso('link para outro site, mailto e tel dizem "para fora do projeto"', async page => {
  await montar(page);
  const r = await page.evaluate(() => { const A = T('A', 'https://site.teste/', { els: [L('a', 'https://outro.teste/x'), L('b', 'mailto:a@b.c'), L('c', 'tel:123')] });
    ligarLinks([A]); return A.els.map(e => e.p.linkSem); });
  assert.deepEqual(r, ['fora', 'fora', 'fora']);
});

caso('peça mesclada: o elemento mesclado liga quando todas as peças vão ao mesmo lugar, e só ele navega', async page => {
  await montar(page);
  const r = await page.evaluate(() => {
    const B = T('B', 'https://site.teste/sobre');
    const A = T('A', 'https://site.teste/', { els: [{ id: 'm', kind: 'merge', p: {}, parts: [L('p1', '/sobre.html'), L('p2', '/sobre.html')] }, { id: 'n', kind: 'merge', p: {}, parts: [L('q1', '/sobre.html'), L('q2', '/outra.html')] }] });
    ligarLinks([A, B]); return { m: A.els[0].p.link, n: A.els[1].p.link || '', pecas: A.els[0].parts.map(x => x.p.link) };
  });
  assert.equal(r.m, 'B'); assert.equal(r.n, ''); assert.deepEqual(r.pecas, ['', ''], 'as peças não ganham vínculo (só o mesclado navega)');
});

caso('<base href> da página vale para resolver os links', async page => {
  const r = await page.evaluate(() => destinoDoLink('sobre', { url: 'https://site.teste/pasta/x.html', base: 'https://site.teste/app/', raiz: 'https://site.teste/' }).destino);
  assert.equal(r, 'https://site.teste/app/sobre');
});

caso('GitHub: link só pelo caminho exato; pasta vai para index; docs/, public/ e /<repo>/ só para link absoluto', async page => {
  const r = await page.evaluate(() => {
    const g = (arqs) => ({ r: 'site', files: new Map(arqs.map(a => [a, 1])) });
    const c = (x) => x ? (x.caminho || (x.ambiguo ? 'AMBIGUO' : '?')) : null;
    return {
      nomeIgualOutraPasta: c(ghAcharLink(g(['index.html', 'blog/sobre.html']), 'sobre.html', 'index.html')),
      prefixoRepo: c(ghAcharLink(g(['index.html', 'sobre.html']), '/site/sobre.html', 'index.html')),
      docsEPublic: c(ghAcharLink(g(['index.html', 'docs/contato.html', 'public/contato.html']), '/contato.html', 'index.html')),
      raizDaPaginaVale: c(ghAcharLink(g(['docs/index.html', 'sobre.html']), '/sobre.html', 'docs/index.html')),
      raizNaoVaiParaDocs: c(ghAcharLink(g(['index.html', 'docs/guia.html']), '/guia.html', 'index.html')),
      barraInvertida: c(ghAcharLink(g(['index.html', 'sobre.html']), '\\\\evil.com\\sobre.html', 'index.html')),
      pasta: c(ghAcharLink(g(['index.html', 'sobre.html', 'sobre/index.html']), 'sobre/', 'index.html')),
      raizDeDocs: c(ghAcharLink(g(['index.html', 'docs/index.html', 'docs/sobre.html']), '/', 'docs/sobre.html')),
      relativoNaoVaiParaDocs: c(ghAcharLink(g(['index.html', 'docs/equipe.html']), 'equipe.html', 'index.html')),
      absolutoEmDocs: c(ghAcharLink(g(['docs/index.html', 'docs/equipe.html']), '/equipe.html', 'docs/index.html')),
    };
  });
  assert.deepEqual(r, { nomeIgualOutraPasta: null, prefixoRepo: 'sobre.html', docsEPublic: null, raizDaPaginaVale: null, raizNaoVaiParaDocs: null, barraInvertida: null, pasta: 'sobre/index.html',
    raizDeDocs: 'docs/index.html', relativoNaoVaiParaDocs: null, absolutoEmDocs: 'docs/equipe.html' });
});

caso('captura forjada com peças mescladas: o elemento não entra (captura.js não gera esse tipo)', async page => {
  const r = await page.evaluate(() => { const s = capturaParaTela({ editorTelasCaptura: 1, url: 'https://site.teste/', screen: { name: 'x', w: 400, h: 300, fill: {}, els: [
    { kind: 'merge', x: 0, y: 0, w: 10, h: 10, pw: 10, ph: 10, p: {}, parts: [{ kind: 'box', x: 0, y: 0, w: 10, h: 10, p: { link: 'x', linkManual: true, linkSem: 'mesma' } }] }] } });
    return s.els.length; });
  assert.equal(r, 0);
});

caso('o resolvedor do GitHub usa a busca exata: arquivo de mesmo nome em outra pasta não vira destino', async page => {
  const r = await page.evaluate(() => {
    const g = { o: 'dono', r: 'site', ref: 'main', files: new Map([['index.html', 1], ['blog/sobre.html', 1]]) };
    const origem = { url: 'https://github.com/dono/site/blob/main/index.html', repo: 'dono/site@main', caminho: 'index.html' };
    return { sobre: resolverGithub(g)(origem)('sobre.html'), outro: resolverGithub(g)({ ...origem, repo: 'dono/outro@main' }) };
  });
  assert.equal(r.sobre.destino, null);
  assert.equal(r.outro, null, 'tela de outro repositório: não sei');
});

caso('rota por hash (#/ ou #!) não liga à página inicial: fica no vínculo à mão, com o motivo', async page => {
  await montar(page);
  const r = await page.evaluate(() => {
    const H = T('H', 'https://x.teste/'), A = T('A', 'https://x.teste/blog.html', { els: [L('a', '/#/contato'), L('b', 'index.html#!/sobre'), L('c', 'index.html#secao')] });
    A.origem.raiz = 'https://x.teste/'; ligarLinks([H, A]); return A.els.map(e => [e.p.link, e.p.linkSem]);
  });
  assert.deepEqual(r, [['', 'rota'], ['', 'rota'], ['H', undefined]], 'âncora comum continua ligando');
});

caso('<base href> de outro endereço vale também para link absoluto', async page => {
  const r = await page.evaluate(() => destinoDoLink('/sobre', { url: 'https://a.teste/x.html', base: 'https://b.teste/app/', raiz: 'https://a.teste/' }).destino);
  assert.equal(r, 'https://b.teste/sobre');
});

caso('vínculo para tela apagada sem destino novo fica vazio, com o motivo', async page => {
  await montar(page);
  const r = await page.evaluate(() => { const A = T('A', 'https://site.teste/', { els: [L('a', '/nada.html', { link: 'apagada' })] }); ligarLinks([A]); return [A.els[0].p.link, A.els[0].p.linkSem]; });
  assert.deepEqual(r, ['', 'nenhuma']);
});

caso('GitHub: link para outro site diz "fora"', async page => {
  const r = await page.evaluate(() => {
    const g = { o: 'dono', r: 'site', ref: 'main', files: new Map([['index.html', 1]]) };
    const o = { url: 'https://github.com/dono/site/blob/main/index.html', repo: 'dono/site@main', caminho: 'index.html' };
    const A = { id: 'A', name: 'A', origem: o, els: [{ id: 'a', kind: 'text', p: { href: 'https://outro.teste/', link: '' } }] };
    ligarLinks([A], resolverGithub(g)); return A.els[0].p.linkSem;
  });
  assert.equal(r, 'fora');
});

caso('linkSem desconhecido num .json sai na abertura', async page => {
  await page.setInputFiles('#fileOpen', { name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ name: 'V', screens: [{ id: 't1', name: 'T', w: 400, h: 300, fill: { type: 'solid', c1: '#fff' }, els: [{ id: 'e1', kind: 'box', x: 0, y: 0, w: 10, h: 10, p: { linkSem: 'qualquer' } }] }] })) });
  await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('Projeto aberto'));
  assert.equal(await page.evaluate(() => scr().els[0].p.linkSem), undefined);
});

caso('mesclar peças que vão à mesma tela mantém o vínculo no elemento mesclado', async page => {
  const r = await page.evaluate(() => {
    const b = newScreen('B', 390, 844); project.screens.push(b);
    addAt('s:rect', 100, 100); const r1 = byId(sel[0]); addAt('c:p', 100, 100); const t1 = byId(sel[0]);
    r1.p.link = b.id; t1.p.link = b.id; sel = [r1.id, t1.id]; mesclar();
    const m = byId(sel[0]); return { kind: m.kind, link: m.p.link === b.id };
  });
  assert.deepEqual(r, { kind: 'merge', link: true });
});

caso('colar um elemento em outra tela não leva o link original junto', async page => {
  const r = await page.evaluate(() => {
    addAt('c:p', 100, 100); const e = byId(sel[0]); e.p.href = '/sobre.html'; e.p.linkSem = 'nenhuma'; copySel();
    const b = newScreen('B', 390, 844); project.screens.push(b); go(b.id); paste(); const c = byId(sel[0]);
    return [c.p.href, c.p.linkSem];
  });
  assert.deepEqual(r, [undefined, undefined]);
});

caso('religar sem mudar nada conta zero; o aviso só soma vínculo que mudou', async page => {
  await montar(page);
  const r = await page.evaluate(() => { const A = T('A', 'https://site.teste/', { els: [L('a', '/sobre.html')] }), B = T('B', 'https://site.teste/sobre');
    return [ligarLinks([A, B]).ligados, ligarLinks([A, B]).ligados]; });
  assert.deepEqual(r, [1, 0]);
});

caso('peça de Minhas formas não leva o link da página de onde saiu', async page => {
  const r = await page.evaluate(() => {
    addAt('c:p', 100, 100); const e = byId(sel[0]); e.p.href = 'outro.html'; e.p.linkSem = 'nenhuma';
    const prompt0 = window.prompt; window.prompt = () => 'Botão'; salvarForma(); window.prompt = prompt0;
    const m = project.minhas.at(-1); addMinha(project.minhas.length - 1, 50, 50); const c = byId(sel[0]);
    return { salvo: [m.p.href, m.p.linkSem], posto: [c.p.href, c.p.linkSem] };
  });
  assert.deepEqual(r, { salvo: [undefined, undefined], posto: [undefined, undefined] });
});

caso('link que agora aponta para a própria tela perde o vínculo automático antigo', async page => {
  await montar(page);
  const r = await page.evaluate(() => { const A = T('A', 'https://site.teste/', { els: [L('a', '/', { link: 'B' })] }), B = T('B', 'https://site.teste/sobre');
    ligarLinks([A, B]); return [A.els[0].p.link, A.els[0].p.linkSem]; });
  assert.deepEqual(r, ['', 'mesma']);
});

caso('peça escondida de um mesclado não conta para o vínculo dele', async page => {
  await montar(page);
  const r = await page.evaluate(() => { const B = T('B', 'https://site.teste/sobre');
    const A = T('A', 'https://site.teste/', { els: [{ id: 'm', kind: 'merge', p: {}, parts: [L('p1', '/sobre.html'), { ...L('p2', '/outra.html'), hidden: true }] }] });
    ligarLinks([A, B]); return A.els[0].p.link; });
  assert.equal(r, 'B');
});

caso('tela importada de uma rota por hash não conta como a página inicial', async page => {
  await montar(page);
  const r = await page.evaluate(() => { const C = T('C', 'https://app.teste/#/contato'), B = T('B', 'https://app.teste/blog', { els: [L('a', '/')] }); B.origem.raiz = C.origem.raiz = 'https://app.teste/';
    ligarLinks([C, B]); return [B.els[0].p.link, B.els[0].p.linkSem]; });
  assert.deepEqual(r, ['', 'nenhuma']);
});
