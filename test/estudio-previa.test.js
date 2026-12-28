// Issue #24: a tela importada guarda o original para comparar, e a prévia ganha zoom e comparação lado a lado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { abrirEstudio, nadaForaDaCaixa } from './helpers/estudio.js';

function caso(nome, fn, { largura = 1600, altura = 1000 } = {}){
  test(nome, async () => {
    const { browser, page, erros } = await abrirEstudio({ largura, altura });
    try { await fn(page); assert.deepEqual(erros, []); } finally { await browser.close(); }
  });
}
// Captura de 2 elementos, como o favorito ou o Por link entregam
const CAPTURA = { editorTelasCaptura: 1, url: 'https://site.teste/', screen: { name: 'Site', w: 1440, h: 900, fill: { type: 'solid', c1: '#ffffff' }, els: [
  { kind: 'text', tag: 'h1', name: 'Título', x: 40, y: 40, w: 600, h: 60, p: { text: 'Olá do site', size: 40 } },
  { kind: 'box', tag: 'div', name: 'Faixa', x: 0, y: 200, w: 1440, h: 300, p: { fill: { type: 'solid', c1: '#ff0000' } } },
] } };
const importar = (page, cap = CAPTURA) => page.evaluate(c => { importCapture(c); return scr().id; }, cap);
const abrirJson = async (page, projeto) => {
  await page.setInputFiles('#fileOpen', { name: 'p.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(projeto)) });
  await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('Projeto aberto'));
};
const tela = (extra = {}) => ({ id: 't1', name: 'T', w: 400, h: 300, fill: { type: 'solid', c1: '#ffffff' }, els: [], ...extra });

/* ---------- Tarefa 2.1: o original ---------- */

caso('a importação guarda o original, que não muda quando a tela é editada', async page => {
  await importar(page);
  const r = await page.evaluate(() => { const S = scr(); S.els[0].p.text = 'Editado'; S.w = 1000; commit();
    return { texto: S.original.els[0].p.text, w: S.original.w, n: S.original.els.length }; });
  assert.deepEqual(r, { texto: 'Olá do site', w: 1440, n: 2 });
});

caso('o original sobrevive a salvar e recarregar', async page => {
  await importar(page);
  await page.waitForTimeout(600);   // o salvamento espera 400 ms
  await page.reload(); await page.waitForSelector('body[data-pronto]');
  assert.equal(await page.evaluate(() => project.screens.at(-1).original?.els.length), 2);
});

caso('projeto antigo sem original abre sem erro (guarda: já passava antes)', async page => {
  await abrirJson(page, { name: 'Velho', screens: [tela()] });
  assert.equal(await page.evaluate(() => scr().original), undefined);
});

caso('original inválido sai; fill e tamanho do original passam pela mesma limpeza de uma tela', async page => {
  await abrirJson(page, { name: 'P', screens: [
    tela({ id: 'a', original: { w: 'x', els: 5 } }),
    tela({ id: 'b', original: { w: '400', h: 300, fill: { type: 'raw', css: 'red;position:fixed;background:url(https://mal.exemplo/a)' }, els: [] } }),
  ] });
  const r = await page.evaluate(() => project.screens.map(s => s.original && { w: s.original.w, css: s.original.fill.css }));
  assert.deepEqual(r, [undefined, { w: 400, css: '' }]);
});

caso('elementos do original passam por limparElemento, com ids próprios', async page => {
  await abrirJson(page, { name: 'P', screens: [tela({ els: [{ id: 'e1', kind: 'box', x: 0, y: 0, w: 10, h: 10, p: {} }], original: { w: 400, h: 300, fill: { type: 'solid', c1: '#fff' }, els: [
    { id: 'e1', kind: 'box', x: 0, y: 0, w: 10, h: 10, p: {} },
    { id: 'o2', kind: '<img src=x onerror=1>', x: 0, y: 0, w: 10, h: 10, p: {} },
    { id: 'o3', kind: 'svg', x: 0, y: 0, w: 10, h: 10, p: { svg: '<svg><image href="x" onerror="window.X=1"/></svg>' } },
  ] } })] });
  const r = await page.evaluate(() => { const o = scr().original;
    return { kinds: o.els.map(e => e.kind), sombra: typeof o.els[0].p.shadow, svg: o.els[1].p.svg, idTela: scr().els[0].id }; });
  assert.deepEqual(r.kinds, ['box', 'svg']);
  assert.equal(r.sombra, 'object');
  assert.doesNotMatch(r.svg, /onerror/);
  assert.equal(r.idTela, 'e1', 'o id do original não muda o da tela');
});

caso('duplicar a tela leva o original junto', async page => {
  await importar(page);
  const r = await page.evaluate(() => { const s = scr(); renderScreens(); document.querySelector(`#pane-screens [data-sid="${s.id}"] [data-sa="dup"]`).click();
    return project.screens.filter(x => x.original).length; });
  assert.equal(r, 2);
});

caso('imagem só do original entra na lista do que falta e é trocada junto quando achada', async page => {
  await importar(page, { ...CAPTURA, screen: { ...CAPTURA.screen, els: [...CAPTURA.screen.els, { kind: 'image', tag: 'div', name: 'Foto', x: 0, y: 0, w: 50, h: 50, p: { src: 'img/foto.png' } }] } });
  const r = await page.evaluate(() => { const S = scr(); S.els = S.els.filter(e => e.kind !== 'image'); commit();
    const falta = imagensFaltando(); trocarURL('img/foto.png', 'data:image/png;base64,AAAA');
    return { falta, src: S.original.els.find(e => e.kind === 'image').p.src }; });
  assert.deepEqual(r.falta, ['img/foto.png']);
  assert.equal(r.src, 'data:image/png;base64,AAAA');
});

/* ---------- Tarefa 2.2: o painel da prévia ---------- */

const abrirPrevia = async page => { await page.click('#top [data-act=preview]'); await page.waitForSelector('#previa.on'); await page.waitForTimeout(150); };
const pv = (page, acao) => page.click(`#previa [data-pv="${acao}"]`);
const escala = (page, vista) => page.$eval(`#${vista} .involucro iframe`, f => +(f.style.transform.match(/scale\(([\d.]+)\)/) || [])[1]);
// duas telas ligadas: a primeira (1440×900, importada) aponta para a segunda (390×844)
async function duasTelas(page, { importarSegunda = false } = {}){
  return page.evaluate(([cap, imp2]) => {
    importCapture(cap); const a = scr();
    let b; if (imp2) { importCapture({ ...cap, screen: { ...cap.screen, name: 'Dois', w: 390, h: 844 } }); b = scr(); }
    else { b = newScreen('Dois', 390, 844); project.screens.push(b); }
    a.els[0].p.link = b.id; go(a.id); commit(); render(); return [a.id, b.id];
  }, [CAPTURA, importarSegunda]);
}

caso('Prévia abre um painel dentro do Studio, sem popup', async page => {
  let popup = false; page.on('popup', () => { popup = true; });
  await abrirPrevia(page);
  assert.equal(await page.isVisible('#previa'), true);
  await page.waitForTimeout(300); assert.equal(popup, false);
});

caso('zoom: Ajustar cabe na vista, + multiplica por 1,2, 100% volta a 1, e o valor aparece', async page => {
  await importar(page); await abrirPrevia(page);
  const esperado = await page.$eval('#pvAtual', v => Math.min(1, (v.clientWidth - 16) / 1440, (v.clientHeight - 16) / 900));
  assert.ok(Math.abs(await escala(page, 'pvAtual') - esperado) < 0.02, 'abre em Ajustar');
  const antes = await escala(page, 'pvAtual'); await pv(page, 'mais');
  assert.ok(Math.abs(await escala(page, 'pvAtual') - antes * 1.2) < 0.01);
  await pv(page, 'cem'); assert.equal(await escala(page, 'pvAtual'), 1);
  assert.equal(await page.textContent('#pvZoom'), '100%');
});

caso('comparar mostra atual e original lado a lado, com o mesmo zoom e a mesma rolagem', async page => {
  await importar(page);
  await page.evaluate(() => { scr().els[0].p.text = 'Texto novo'; commit(); render(); });
  await abrirPrevia(page); await pv(page, 'comparar');
  const srcdoc = await page.evaluate(() => [...document.querySelectorAll('#previa .vista:not([hidden]) iframe')].map(f => f.srcdoc));
  assert.equal(srcdoc.length, 2);
  assert.match(srcdoc[0], /Texto novo/); assert.match(srcdoc[1], /Olá do site/); assert.doesNotMatch(srcdoc[1], /Texto novo/);
  await pv(page, 'cem'); await pv(page, 'mais'); await pv(page, 'mais');
  assert.equal(await escala(page, 'pvAtual'), await escala(page, 'pvOriginal'));
  await page.$eval('#pvAtual', v => { v.scrollTop = 300; v.scrollLeft = 200; });
  await page.waitForTimeout(200);
  const pos = await page.evaluate(() => ['pvAtual', 'pvOriginal'].map(id => [document.getElementById(id).scrollTop, document.getElementById(id).scrollLeft]));
  assert.deepEqual(pos[1], pos[0], 'a outra vista vai para a mesma posição');
  assert.ok(pos[0][0] > 0 && pos[0][1] > 0, 'rolou de verdade');
});

caso('trocar de tela dentro da prévia redimensiona a vista para a tela nova', async page => {
  await duasTelas(page); await abrirPrevia(page); await pv(page, 'cem');
  await page.frameLocator('#pvAtual iframe').locator('.screen:not([hidden]) [data-go]').evaluate(n => n.click());
  await page.waitForFunction(() => document.querySelector('#pvAtual .involucro').style.width === '390px');
});

caso('sem original, Comparar e Esquecer ficam desativados com o motivo à vista', async page => {
  await page.evaluate(() => { addAt('c:h1', 200, 100); commit(); render(); });
  await abrirPrevia(page);
  const r = await page.evaluate(() => { const b = document.querySelector('#previa [data-pv="comparar"]'), m = document.getElementById(b.getAttribute('aria-describedby'));
    return { off: b.disabled, esquecer: document.querySelector('#previa [data-pv="esquecer"]').disabled, motivo: m?.textContent, visivel: !!m?.offsetParent }; });
  assert.deepEqual(r, { off: true, esquecer: true, motivo: 'Esta tela não tem a captura original (não foi importada, ou foi importada antes desta versão).', visivel: true });
});

caso('Esquecer o original apaga, diz o motivo, e o desfazer traz de volta', async page => {
  await importar(page); await abrirPrevia(page);
  await pv(page, 'esquecer');
  assert.equal(await page.evaluate(() => scr().original), undefined);
  assert.equal(await page.textContent('#pvMotivo'), 'O original foi esquecido.');
  assert.equal(await page.$eval('#previa [data-pv="comparar"]', b => b.disabled), true);
  await pv(page, 'fechar'); await page.keyboard.press('Control+z');
  assert.equal(await page.evaluate(() => scr().original?.els.length), 2);
});

caso('com a prévia aberta, os atalhos do editor não agem; Esc fecha e mantém a seleção', async page => {
  await page.evaluate(() => { addAt('c:h1', 200, 100); commit(); render(); });
  const antes = await page.evaluate(() => ({ n: scr().els.length, sel: [...sel] }));
  await abrirPrevia(page);
  await page.keyboard.press('Delete'); await page.keyboard.press('Control+d');
  assert.equal(await page.evaluate(() => scr().els.length), antes.n);
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#previa'), false);
  assert.deepEqual(await page.evaluate(() => [...sel]), antes.sel);
});

caso('Esc com o foco dentro da vista também fecha a prévia', async page => {
  await importar(page); await abrirPrevia(page);
  await page.frameLocator('#pvAtual iframe').locator('body').click();
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !document.querySelector('#previa').classList.contains('on'));
});

caso('Abrir em nova aba continua, na tela que está na vista', async page => {
  const [, b] = await duasTelas(page); await abrirPrevia(page);
  await page.frameLocator('#pvAtual iframe').locator('.screen:not([hidden]) [data-go]').evaluate(n => n.click());
  await page.waitForFunction(id => PREVIA.telaId === id, b);
  const [pop] = await Promise.all([page.waitForEvent('popup'), pv(page, 'aba')]);
  await pop.waitForLoadState();
  const dentro = pop.frames()[1]; await dentro.waitForSelector('section.screen', { state: 'attached' });
  assert.equal(await dentro.evaluate(() => document.querySelector('section.screen:not([hidden])').id), 's-' + b);
});

caso('as vistas são iframes isolados (sandbox sem allow-same-origin)', async page => {
  await importar(page); await abrirPrevia(page); await pv(page, 'comparar');
  assert.deepEqual(await page.$$eval('#previa iframe', fs => fs.map(f => f.getAttribute('sandbox'))), ['allow-scripts', 'allow-scripts']);
});

caso('exportHTML sem opções sai igual ao valor de referência, byte a byte', async page => {
  // projeto fixo (ids e nomes fixos); o hash foi gerado em 27/12/2026, quando a página exportada passou a rolar. Se uma mudança no HTML exportado
  // for de propósito, gere de novo com o mesmo projeto e troque o valor.
  const html = await page.evaluate(() => {
    project = { name: 'Fixo', screens: [
      { id: 'tA', name: 'Início', w: 390, h: 844, fill: { type: 'linear', c1: '#ffffff', c2: '#eeeeee', angle: 180 }, els: [] },
      { id: 'tB', name: 'Sobre', w: 390, h: 844, fill: { type: 'solid', c1: '#fafafa' }, els: [] } ] };
    cur = 'tA'; addAt('c:h1', 195, 100); addAt('c:btn', 195, 300); byId(sel[0]).p.link = 'tB';
    project.screens[0].els.forEach((e, i) => { e.id = 'e' + i; e.name = 'Peça ' + i; });
    return exportHTML('tA');
  });
  assert.equal(createHash('sha256').update(html, 'utf8').digest('hex'), 'f5813601c4348d2e9562c49a7c4d2153e37f726316c5b08c725a64490daeaf66');
});

caso('o script da prévia roda dentro da vista, sem erro de CSP', async page => {
  await importar(page);
  const chegou = page.evaluate(() => new Promise(ok => addEventListener('message', e => e.data?.tipo === 'previa-tela' && ok(e.data))));
  await abrirPrevia(page);
  const m = await chegou; assert.equal(m.w, 1440);
});

caso('no celular, comparar empilha as vistas e nada sai do painel', async page => {
  await importar(page); await abrirPrevia(page); await pv(page, 'comparar');
  const r = await page.evaluate(() => { const a = document.querySelector('#pvAtual').getBoundingClientRect(), o = document.querySelector('#pvOriginal').getBoundingClientRect(); return o.top >= a.bottom - 1; });
  assert.equal(r, true, 'o original fica embaixo da atual');
  assert.deepEqual(await nadaForaDaCaixa(page, '#previa .previa-barra'), { fora: [], rolaPagina: false, cabe: true });
}, { largura: 390, altura: 800 });

caso('comparar segue a troca de tela: mostra o original da tela nova, ou o aviso', async page => {
  await duasTelas(page, { importarSegunda: true }); await abrirPrevia(page); await pv(page, 'comparar');
  const orig1 = await page.$eval('#pvOriginal iframe', f => f.srcdoc);
  await page.frameLocator('#pvAtual iframe').locator('.screen:not([hidden]) [data-go]').evaluate(n => n.click());
  await page.waitForFunction(o => document.querySelector('#pvOriginal iframe').srcdoc !== o, orig1);
  assert.match(await page.$eval('#pvOriginal iframe', f => f.srcdoc), /width: 390px/);
});

caso('comparar com tela sem original mostra o aviso no lugar do original', async page => {
  await duasTelas(page); await abrirPrevia(page); await pv(page, 'comparar');
  await page.frameLocator('#pvAtual iframe').locator('.screen:not([hidden]) [data-go]').evaluate(n => n.click());
  await page.waitForSelector('#pvOriginal .pvAviso:not([hidden])');
  assert.equal(await page.textContent('#pvOriginal .pvAviso'), 'Esta tela não tem original para comparar.');
});

/* ---------- Revisão: foco, gaveta, aviso, janela ---------- */

caso('Tab não sai do painel: passa pelos botões e pelas vistas e nunca chega ao editor escondido', async page => {
  await importar(page); await abrirPrevia(page); await pv(page, 'comparar');
  const fora = [];
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab');
    const onde = await page.evaluate(() => { const a = document.activeElement; return a === document.body || a.closest('#previa') ? '' : a.tagName + (a.id ? '#' + a.id : ''); });
    if (onde) fora.push(onde);
  }
  assert.deepEqual(fora, []);
  // o que garante: com o painel aberto, o resto da página fica inert (fora do Tab e do leitor de tela)
  const inert = () => page.evaluate(() => [...document.body.children].filter(n => !['previa', 'toast'].includes(n.id) && n.tagName !== 'SCRIPT').map(n => n.inert));
  assert.ok((await inert()).every(Boolean), 'aberto: o resto da página fica inert');
  await pv(page, 'fechar');
  assert.ok((await inert()).every(v => !v), 'fechado: nada fica inert');
});

caso('no celular, Esc com a gaveta aberta fecha só a prévia', async page => {
  await page.evaluate(() => abrirGaveta('left'));
  await abrirPrevia(page);
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('#previa'), false);
  assert.equal(await page.evaluate(() => document.body.dataset.gaveta), 'left');
}, { largura: 390, altura: 800 });

caso('comparar com tela sem original: só o aviso, sem o desenho da tela anterior atrás', async page => {
  await duasTelas(page); await abrirPrevia(page); await pv(page, 'comparar');
  await page.frameLocator('#pvAtual iframe').locator('.screen:not([hidden]) [data-go]').evaluate(n => n.click());
  await page.waitForSelector('#pvOriginal .pvAviso:not([hidden])');
  const r = await page.evaluate(() => { const f = document.querySelector('#pvOriginal iframe'), inv = document.querySelector('#pvOriginal .involucro');
    return { iframe: getComputedStyle(f).display, largura: inv.getBoundingClientRect().width }; });
  assert.deepEqual(r, { iframe: 'none', largura: 0 });
});

caso('mudar o tamanho da janela reajusta a prévia, se ela estava em Ajustar', async page => {
  await importar(page); await abrirPrevia(page);
  await page.setViewportSize({ width: 900, height: 700 }); await page.waitForTimeout(300);
  const r = await page.$eval('#pvAtual', v => ({ cabe: v.scrollWidth <= v.clientWidth + 1 && v.scrollHeight <= v.clientHeight + 1 }));
  assert.deepEqual(r, { cabe: true });
  await pv(page, 'cem'); const z = await escala(page, 'pvAtual');
  await page.setViewportSize({ width: 1000, height: 760 }); await page.waitForTimeout(300);
  assert.equal(await escala(page, 'pvAtual'), z, 'com zoom escolhido à mão, a janela não muda o zoom');
});

caso('Esquecer o original avisa como desfazer', async page => {
  await importar(page); await abrirPrevia(page); await pv(page, 'esquecer');
  assert.match(await page.textContent('#toast'), /Ctrl\+Z/);
});

caso('rolagem sincronizada com telas de alturas diferentes: a mais longa vai até o fim, a curta para no fim dela', async page => {
  await importar(page);
  await page.evaluate(() => { const S = scr(); S.original.h = 3000; S.h = 1500; commit(); });
  await abrirPrevia(page); await pv(page, 'comparar'); await pv(page, 'cem');
  await page.$eval('#pvOriginal', v => { v.scrollTop = 1200; }); await page.waitForTimeout(250);
  const r = await page.evaluate(() => { const a = document.getElementById('pvAtual'), o = document.getElementById('pvOriginal');
    return { original: o.scrollTop, atual: a.scrollTop, fimAtual: a.scrollHeight - a.clientHeight }; });
  assert.equal(r.original, 1200, 'a vista mais longa não é puxada de volta');
  assert.equal(r.atual, r.fimAtual, 'a mais curta fica no fim dela');
  await page.$eval('#pvAtual', v => { v.scrollTop = 100; }); await page.waitForTimeout(250);
  assert.equal(await page.$eval('#pvOriginal', v => v.scrollTop), 100, 'rolar a atual também puxa o original');
});

caso('trocar entre Atual e Comparar não apaga o zoom escolhido à mão; comparando, as telas começam do mesmo canto', async page => {
  await importar(page); await abrirPrevia(page); await pv(page, 'cem'); await pv(page, 'mais');
  const z = await escala(page, 'pvAtual'); await pv(page, 'comparar'); await page.waitForTimeout(100);
  assert.equal(await escala(page, 'pvAtual'), z);
  assert.equal(await page.$eval('#pvAtual .involucro', n => getComputedStyle(n).marginLeft), '0px');
});

caso('no celular, Ajustar é pela largura (a tela alta não fica minúscula)', async page => {
  await importar(page); await page.evaluate(() => { scr().h = 2400; scr().original.h = 2400; commit(); });
  await abrirPrevia(page); await pv(page, 'comparar'); await page.waitForTimeout(150);
  const esperado = await page.$eval('#pvAtual', v => Math.min(1, (v.clientWidth - 16) / 1440));
  assert.ok(Math.abs(await escala(page, 'pvAtual') - esperado) < 0.02);
}, { largura: 390, altura: 800 });

caso('original grande demais (vira iframe desse tamanho) não entra', async page => {
  await abrirJson(page, { name: 'P', screens: [tela({ original: { w: 1e9, h: 300, fill: { type: 'solid', c1: '#fff' }, els: [] } })] });
  assert.equal(await page.evaluate(() => scr().original), undefined);
});
