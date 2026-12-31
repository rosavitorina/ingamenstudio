import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL_LANDING = pathToFileURL(path.join(raiz, 'index.html')).href;

// Contraste WCAG entre duas cores "rgb(r, g, b)" (mesmas funções de identidade.test.js).
const lum = c => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

async function abrirLanding({ largura = 1440, altura = 900, menosMovimento = false, semJs = false, toque = false, agente, antes } = {}) {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: largura, height: altura }, reducedMotion: menosMovimento ? 'reduce' : 'no-preference', javaScriptEnabled: !semJs, hasTouch: toque, isMobile: toque, userAgent: agente });
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => m.type() === 'error' && erros.push(m.text()));
  page.on('requestfailed', r => erros.push(`faltou ${r.url()}`));
  if (antes) await page.addInitScript(antes);
  await page.goto(URL_LANDING, { waitUntil: 'load' });
  return { browser, page, erros };
}

async function comLanding(opcoes, fn) {
  const l = await abrirLanding(opcoes);
  try { await fn(l); } finally { await l.browser.close(); }
}

// Cor de fundo efetiva: sobe pelos pais até achar um fundo opaco.
const fundoDe = (page, sel) => page.$eval(sel, el => {
  for (let n = el; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; if (c && !/rgba\(.*, 0\)|transparent/.test(c)) return c; }
  return 'rgb(255, 255, 255)';
});

test('carrega sem erros nem arquivos faltando', () => comLanding({}, async ({ page, erros }) => {
  await page.waitForTimeout(300);
  assert.deepEqual(erros, []);
}));

test('topo tem logo, frase e dois botões', () => comLanding({}, async ({ page }) => {
  assert.ok(await page.$('header.palco .logo[role=img][aria-label="Ingamen Studio"]'), 'logo');
  assert.match(await page.textContent('header.palco'), /sem login/i);
  assert.match(await page.textContent('header.palco a.btn.pri'), /STUDIO/);
  assert.match(await page.getAttribute('header.palco a.btn.pri', 'aria-label'), /Studio/, 'o nome acessível contém o texto à vista');
  assert.equal(await page.getAttribute('header.palco a.btn.pri', 'href'), 'editor-telas/index.html');
  assert.match(await page.getAttribute('header.palco a.btn.sec', 'href'), /github\.com\/rosavitorina\/ingamenstudio/);
}));

test('o nome aparece inteiro no logo e em uma frase logo depois do título', () => comLanding({}, async ({ page }) => {
  assert.equal(await page.textContent('.cabeca .logo .nome'), 'ingamen studio', 'sem letras soltas em elementos separados');
  assert.match(await page.textContent('header.palco .frase'), /^O Ingamen Studio é um editor de telas completo\./);
  assert.ok(await page.evaluate(() => document.querySelector('header.palco h1').compareDocumentPosition(document.querySelector('header.palco .frase')) & Node.DOCUMENT_POSITION_FOLLOWING), 'a frase vem depois do título');
  await page.evaluate(() => Promise.all([document.fonts.load('800 27px Mincho'), document.fonts.ready]));   // com a fonte reserva a largura é outra
  const linhas = await page.$eval('header.palco .frase span', s => Math.round(s.getBoundingClientRect().height / parseFloat(getComputedStyle(s).lineHeight)));
  assert.equal(linhas, 1, 'no computador a frase fica em uma linha');
  const [fim, telas] = await page.evaluate(() => { const g = document.createRange(); g.selectNodeContents(document.querySelector('header.palco .frase span')); return [g.getBoundingClientRect().right, document.querySelector('.telas').getBoundingClientRect().left]; });
  assert.ok(fim <= telas, `a frase (${fim}) não entra na área das telas (${telas})`);
}));

// As oito peças da mesa, na ordem: uma ideia em cada, com painel, print e vídeo do mesmo nome
const PECAS = ['link', 'capturar', 'github', 'editar', 'textos', 'comparar', 'imprimir', 'exportar'];
test('oito peças no começo do conteúdo, cada uma com o seu painel', () => comLanding({}, async ({ page }) => {
  const pecas = await page.$$eval('main .mesa button.peca', ps => ps.map(p => [p.getAttribute('aria-controls'), p.querySelector('strong').textContent.toLowerCase()]));
  assert.deepEqual(pecas, PECAS.map(p => [`painel-${p}`, p]));
}));

test('recursos com print e alt', () => comLanding({ semJs: true }, async ({ page }) => {
  for (const img of await page.$$('.painel img')) { await img.scrollIntoViewIfNeeded(); await page.waitForFunction(i => i.complete, img); }
  const imgs = await page.$$eval('.painel', ss => ss.map(s => { const i = s.querySelector('img'); return i && { alt: i.alt, ok: i.complete && i.naturalWidth > 0 }; }));
  assert.equal(imgs.length, 8);
  for (const i of imgs.filter(Boolean)) { assert.ok(i.alt.trim()); assert.ok(i.ok); }
  assert.equal(imgs.filter(Boolean).length, 8, 'todos os recursos têm print');
}));

test('como foi feito', () => comLanding({}, async ({ page }) => {
  assert.ok((await page.$$('#feito .peca.mini')).length >= 5);
  const t = await page.textContent('#feito');
  assert.match(t, /node --test/); assert.match(t, /WCAG/);
}));

test('contraste do topo, do botão e dos títulos', () => comLanding({}, async ({ page }) => {
  const cor = sel => page.$eval(sel, el => getComputedStyle(el).color);
  for (const sel of ['header.palco h1', 'header.palco h1 .rosa', 'header.palco .frase', 'header.palco a.btn.pri', 'header.palco a.btn.sec'])
    assert.ok(contraste(await cor(sel), await fundoDe(page, sel)) >= 4.5, sel);
  const pecas = await page.$$('main button.peca');
  assert.equal(pecas.length, 8);
  for (const pc of pecas) {
    await pc.click(); const id = await pc.getAttribute('aria-controls');
    for (const sel of [`#${id} h2`, `#${id} p`, `#${id} .rotulo`]) assert.ok(contraste(await cor(sel), await fundoDe(page, sel)) >= 4.5, sel);
  }
}));

test('celular 360px: sem rolar para o lado e botão alto', () => comLanding({ largura: 360, altura: 740 }, async ({ page }) => {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 360), 'rola para o lado');
  assert.ok((await page.$eval('a.btn.pri', b => b.getBoundingClientRect().height)) >= 44);
}));

test('ordem do Tab e foco visível', () => comLanding({}, async ({ page }) => {
  for (const sel of ['.pular', 'a.btn.pri', '#atalho', 'a.btn.sec']) {
    await page.keyboard.press('Tab');
    assert.ok(await page.$eval(sel, el => el === document.activeElement), sel);
    assert.notEqual(await page.$eval(sel, el => getComputedStyle(el).outlineStyle), 'none', sel);
  }
}));

const opacidades = page => page.$$eval('.tl-el', els => els.map(e => getComputedStyle(e).opacity));
// O botão STUDIO pulsa sem parar, de propósito (desenho da dona do projeto); fora ele, nada fica em movimento.
const rodando = page => page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.animationName !== 'pulsa').length);
const pulsando = page => page.evaluate(() => document.getAnimations().filter(a => a.playState === 'running' && a.animationName === 'pulsa').map(a => a.effect.target.className));

test('a telinha se monta e para', () => comLanding({}, async ({ page }) => {
  assert.equal(await page.$('body[data-montada]'), null, 'já começou montada');
  await page.waitForSelector('body[data-montada]', { timeout: 4000 });
  assert.ok((await opacidades(page)).every(o => o === '1'));
  assert.equal(await rodando(page), 0);
  assert.deepEqual(await pulsando(page), ['studio-caixa a-vista'], 'só o botão STUDIO pulsa');
}));

test('o STUDIO só pulsa enquanto está à vista', () => comLanding({}, async ({ page }) => {
  await page.waitForFunction(() => document.querySelector('.studio-caixa').classList.contains('a-vista'));
  assert.deepEqual(await pulsando(page), ['studio-caixa a-vista']);
  await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
  await page.waitForFunction(() => !document.querySelector('.studio-caixa').classList.contains('a-vista'));
  assert.deepEqual(await pulsando(page), [], 'fora da tela, parado');
  await page.evaluate(() => scrollTo(0, 0));
  await page.waitForFunction(() => document.querySelector('.studio-caixa').classList.contains('a-vista'));
  assert.deepEqual(await pulsando(page), ['studio-caixa a-vista'], 'voltou à tela, voltou a pulsar');
}));

test('menos movimento: a telinha já aparece montada', () => comLanding({ menosMovimento: true }, async ({ page }) => {
  assert.ok(await page.$('body[data-montada]'));
  assert.ok((await opacidades(page)).every(o => o === '1'));
  assert.equal(await rodando(page), 0);
  assert.deepEqual(await pulsando(page), ['studio-caixa a-vista'], 'o pulso do STUDIO continua (pedido da dona do projeto)');
}));

// Com "menos movimento", nenhuma transição pode começar ao abrir. A regra antiga do tema (0,01 ms em todo elemento) criava
// uma a cada mudança de estilo, que numa máquina lenta ainda aparecia rodando. O teste conta os eventos transitionrun
// desde o começo da página, o que pega até a transição que já acabou.
test('menos movimento: nenhuma transição começa ao abrir', () => comLanding({ menosMovimento: true,
  antes: () => { window.__transicoes = 0; addEventListener('transitionrun', () => { window.__transicoes++; }, true); } }, async ({ page }) => {
  await page.waitForSelector('body[data-montada]');
  await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => window.__transicoes), 0);
}));

test('a capa mostra a tela de computador atrás do celular', () => comLanding({}, async ({ page }) => {
  const r = await page.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(); const pc = q('.tela-pc'), cel = q('.telinha'); return { pc: [pc.left, pc.right, pc.top, pc.bottom, pc.width, pc.height], cel: [cel.left, cel.right, cel.top, cel.bottom], pecas: document.querySelectorAll('.tela-pc .tl-el').length, frente: document.elementFromPoint(cel.left + cel.width / 2, cel.top + cel.height / 2).closest('.telinha, .tela-pc').className }; });
  assert.ok(r.pc[4] > r.pc[5] && r.pc[4] >= 200, 'a tela de computador é deitada e grande o bastante');
  assert.ok(r.pc[0] < r.cel[0] && r.pc[1] > r.cel[0], 'fica à esquerda do celular, encostando por trás');
  assert.ok(r.pc[2] > r.cel[2] && r.pc[3] < r.cel[3], 'mais baixa que o celular');
  assert.equal(r.frente, 'telinha', 'o celular fica na frente');
  assert.equal(r.pecas, 2);
}));

test('celular 360px: as duas telas cabem sem cortar', () => comLanding({ largura: 360, altura: 740 }, async ({ page }) => {
  const r = await page.evaluate(() => ['.tela-pc', '.telinha'].map(s => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, b.right]; }));
  for (const [e, d] of r) assert.ok(e >= 0 && d <= 360, `de ${e} a ${d}`);
}));

test('cada peça abre o painel com o mesmo número', () => comLanding({}, async ({ page }) => {
  const pecas = await page.$$eval('main button.peca', ps => ps.map(p => ({ num: p.querySelector('.num').textContent.trim(), alvo: p.getAttribute('aria-controls') })));
  assert.equal(new Set(pecas.map(p => p.alvo)).size, 8, 'duas peças levam ao mesmo lugar');
  for (const { num, alvo } of pecas) {
    const rotulo = await page.$eval(`#${alvo}.painel .rotulo`, el => el.textContent);
    assert.match(rotulo, new RegExp(`^0${num} `), `peça ${num} leva a "${rotulo}"`);
  }
}));

test('o texto não promete o que o projeto não faz', () => comLanding({}, async ({ page }) => {
  const tudo = await page.textContent('body');
  assert.doesNotMatch(tudo, /Funciona offline|cada fluxo tem teste|WCAG 2\.2/);
  assert.match(await page.textContent('#feito'), /WCAG AA/);
  assert.doesNotMatch(await page.textContent('header .frase'), /importe um repositório[^.]*abre e funciona/);
}));

test('sem rótulo pequeno em cima do título do topo', () => comLanding({}, async ({ page }) => {
  assert.equal(await page.$('.heroi .rotulo'), null);
}));

// ===== versão maximalista =====

test('texto das peças legível: ≥ 11px e contraste AA sobre o marfim', () => comLanding({}, async ({ page }) => {
  // a peça aberta é vermelha, com texto branco: tem teste próprio ("peça aberta fica vermelha e legível")
  const r = await page.$$eval('.peca strong, .peca .canto, .peca .num', els => els.filter(e => !e.closest('[aria-expanded="true"]')).map(e => ({ t: parseFloat(getComputedStyle(e).fontSize), cor: getComputedStyle(e).color, txt: e.textContent })));
  for (const { t, txt } of r) assert.ok(t >= 11, `"${txt}" com ${t}px`);
  for (const { cor, txt } of r) assert.ok(contraste(cor, 'rgb(241, 229, 223)') >= 4.5, `"${txt}" ${cor} sobre o marfim`);
}));

// Textos em Mincho ou Dela que o navegador desenhou com outra fonte (caractere fora do recorte).
// Pergunta ao próprio Chromium, pelo protocolo do DevTools, quais fontes desenharam cada elemento.
async function faltandoNasFontes(page) {
  await page.evaluate(() => document.fonts.ready);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  // cada texto com o elemento que o contém (a fonte vem do elemento; a pergunta vai para o texto, sem misturar filhos)
  const textos = [];
  const andar = (n, pai) => { if (n.nodeType === 3 && pai && n.nodeValue.trim() && !['SCRIPT', 'STYLE'].includes(pai.nodeName)) textos.push([n, pai]); for (const c of n.children || []) andar(c, n.nodeType === 1 ? n : pai); };
  andar(root, null);
  const faltando = [];
  for (const [texto, pai] of textos) {
    const { computedStyle } = await cdp.send('CSS.getComputedStyleForNode', { nodeId: pai.nodeId });
    const fam = (computedStyle.find(p => p.name === 'font-family')?.value || '').split(',')[0].replace(/"/g, '').trim();
    if (!['Mincho', 'Dela'].includes(fam)) continue;
    const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId: texto.nodeId });
    for (const f of fonts.filter(f => !f.isCustomFont)) faltando.push(`${fam}: desenhado em ${f.familyName} ("${texto.nodeValue.trim().slice(0, 20)}")`);
  }
  if (faltando.length) {   // diz quais caracteres caíram fora, para a mensagem do teste
    const chars = await page.evaluate(() => [...document.querySelectorAll('body *')]
      .filter(el => /^"?(Mincho|Dela)/.test(getComputedStyle(el).fontFamily))
      .map(el => [...el.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('')).join(''));
    faltando.push(`texto: ${[...new Set(chars.replace(/\s/g, ''))].filter(c => /[^\x00-\xff]/.test(c)).join('')}`);
  }
  await cdp.detach();
  return faltando;
}

test('fontes orientais carregam e cobrem todo o texto que usa elas', () => comLanding({}, async ({ page }) => {
  const carregadas = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family.replace(/"/g, '')); });
  for (const f of ['Mincho', 'Dela']) assert.ok(carregadas.includes(f), `${f} não carregou`);
  assert.deepEqual(await faltandoNasFontes(page), []);
}));

test('textos do topo legíveis até no tom mais claro do degradê', () => comLanding({}, async ({ page }) => {
  const claro = 'rgb(91, 58, 72)';   // --palco-a, a parada mais clara do fundo do topo
  const cor = sel => page.$eval(sel, el => getComputedStyle(el).color);
  for (const sel of ['.cabeca .meta', '.rodape-capa', 'header.palco .frase', 'header.palco .frase b'])
    assert.ok(contraste(await cor(sel), claro) >= 4.5, `${sel} ${contraste(await cor(sel), claro).toFixed(2)}`);
  assert.ok(contraste(await cor('header.palco h1 .rosa'), claro) >= 3, 'título rosa (texto grande)');
  // as palavras em destaque da frase são negrito de 20px ou mais: contam como texto grande (3:1)
  const em = await page.$eval('header.palco .frase em', el => ({ t: parseFloat(getComputedStyle(el).fontSize), p: +getComputedStyle(el).fontWeight }));
  assert.ok(em.t >= 18.66 && em.p >= 700, 'destaque da frase é texto grande');
  assert.ok(contraste(await cor('header.palco .frase em'), claro) >= 3, 'destaque da frase');
}));

test('"Vol. 01" separado do resto da linha', () => comLanding({ largura: 360, altura: 740 }, async ({ page }) => {
  assert.match(await page.$eval('.cabeca .meta', el => el.innerText), /Vol\. 01\s+\S/);
}));

test('a checagem de fontes pega um kanji fora do recorte', () => comLanding({}, async ({ page }) => {
  await page.evaluate(() => {
    for (const [fam, peso] of [['Mincho', 800], ['Dela', 400]]) {
      const s = document.createElement('span'); s.textContent = '猫'; s.style.cssText = `font-family:${fam};font-weight:${peso}`; document.body.append(s);
    }
  });
  const faltando = (await faltandoNasFontes(page)).join(' ');
  assert.match(faltando, /Mincho: desenhado em/); assert.match(faltando, /Dela: desenhado em/); assert.match(faltando, /猫/);
}));

test('nome ingamen em destaque no topo', () => comLanding({}, async ({ page }) => {
  const tam = await page.$eval('header.palco .logo .nome', el => parseFloat(getComputedStyle(el).fontSize));
  assert.ok(tam >= 80, `nome com ${tam}px`);
}));

test('nome ingamen em destaque também no celular', () => comLanding({ largura: 360, altura: 740 }, async ({ page }) => {
  const tam = await page.$eval('header.palco .logo .nome', el => parseFloat(getComputedStyle(el).fontSize));
  assert.ok(tam >= 34, `nome com ${tam}px`);
}));

test('título com três tamanhos e duas fontes', () => comLanding({}, async ({ page }) => {
  const partes = await page.$$eval('header.palco h1 > span', ss => ss.map(s => ({ t: parseFloat(getComputedStyle(s).fontSize), f: getComputedStyle(s).fontFamily })));
  assert.equal(partes.length, 3);
  assert.equal(new Set(partes.map(p => p.t)).size, 3, 'tamanhos iguais');
  assert.match(partes[0].f, /Mincho/);
  assert.match(partes[2].f, /Dela/);
  assert.ok(partes[0].t >= 2.5 * partes[1].t, 'contraste de escala fraco entre as duas primeiras linhas');
  assert.equal((await page.textContent('header.palco h1')).trim(), 'Edite qualquer site no navegador, sem login.', 'o título diz o que o Studio faz');
}));

test('kanji decorativos em cada seção e escondidos do leitor de tela', () => comLanding({}, async ({ page }) => {
  assert.equal((await page.$$('.painel .kanji')).length, 8);
  const expostos = await page.$$eval('.kanji, .hanko, .vertical, .assinatura, .faixa-nome', els => els.filter(e => !e.closest('[aria-hidden="true"]')).map(e => e.className));
  assert.deepEqual(expostos, []);
  assert.match(await page.textContent('footer .assinatura'), /ingamen/);
  assert.match(await page.textContent('#nome'), /in de dentro[^]*gamen, tela[^]*イン画面/);
  assert.ok(await page.evaluate(async () => (await document.fonts.load('700 40px Kaisei', 'イン画面')).length), 'fonte da palavra inteira');
}));

// ===== gaveta, topo preto =====

test('topo preto com o nome gigante cortado em cima', () => comLanding({}, async ({ page }) => {
  assert.equal(await page.$eval('header.palco', el => getComputedStyle(el).backgroundColor), 'rgb(14, 11, 12)');
  const f = await page.$eval('header.palco .faixa-nome', el => {
    const h = el.closest('header').getBoundingClientRect(), r = el.getBoundingClientRect();
    return { txt: el.textContent, escondido: !!el.closest('[aria-hidden="true"]'), tam: parseFloat(getComputedStyle(el).fontSize), cortado: r.top < h.top };
  });
  assert.match(f.txt, /ingamen/); assert.ok(f.escondido, 'leitor de tela lê a faixa');
  assert.ok(f.tam >= 150, `faixa com ${f.tam}px`); assert.ok(f.cortado, 'não está cortada na borda de cima');
}));

const abertos = page => page.$$eval('.painel', ps => ps.filter(p => !p.hidden && getComputedStyle(p).display !== 'none').map(p => p.id));
const expandidas = page => page.$$eval('main button.peca', ps => ps.map(p => p.getAttribute('aria-expanded')));
const soAberta = n => PECAS.map((_, i) => String(i + 1 === n));   // 0 = nenhuma
const peca = n => `main .mesa li:nth-child(${n}) button.peca`;

// Até 980px de largura (tablet e celular) o recurso abre numa gaveta embaixo das peças; acima disso fica ao lado delas.
const TABLET = { largura: 900, altura: 900 };

test('tablet: nada aberto ao carregar, com a dica', () => comLanding(TABLET, async ({ page }) => {
  assert.deepEqual(await abertos(page), []);
  assert.deepEqual(await expandidas(page), soAberta(0));
  assert.ok(await page.isVisible('.dica')); assert.match(await page.$eval('.dica', el => el.innerText), /Clique em uma peça/i);
}));

test('computador: a primeira peça já vem aberta, com o print à esquerda e o texto embaixo das peças', () => comLanding({}, async ({ page }) => {
  assert.deepEqual(await abertos(page), ['painel-link']);
  assert.deepEqual(await expandidas(page), soAberta(1));
  const caixa = sel => page.$eval(sel, el => { const r = el.getBoundingClientRect(); return { esq: r.left, dir: r.right, topo: r.top + scrollY, base: r.bottom + scrollY }; });
  const [janela, mesa, texto, faixa] = [await caixa('#painel-link .janela'), await caixa('main .mesa'), await caixa('#painel-link .texto'), await caixa('.mesa-faixa')];
  assert.ok(janela.dir < mesa.esq, 'o print não ficou à esquerda das peças');
  assert.ok(janela.topo < mesa.base && janela.base > mesa.topo, 'o print não ficou na altura das peças');
  assert.ok(texto.topo >= mesa.base && Math.abs(texto.esq - mesa.esq) < 2, 'o texto não ficou embaixo das peças');
  assert.ok(janela.base <= faixa.base && texto.base <= faixa.base, 'algo vazou da faixa');
  assert.ok(await page.isVisible('#painel-link h2')); assert.ok(await page.isVisible('#painel-link img'));
}));

test('computador: clicar em outra peça troca, e clicar na aberta não fecha', () => comLanding({}, async ({ page }) => {
  await page.click(peca(4)); assert.deepEqual(await abertos(page), ['painel-editar']);
  await page.click(peca(4)); assert.deepEqual(await abertos(page), ['painel-editar'], 'no computador sempre fica uma aberta');
  await page.focus(peca(4)); await page.keyboard.press('Escape'); assert.deepEqual(await abertos(page), ['painel-editar']);
  await page.focus(peca(1)); await page.keyboard.press('Enter'); assert.deepEqual(await abertos(page), ['painel-link']);
  assert.ok(await page.isVisible('#painel-link img'));
}));

test('computador: trocar de peça não muda a altura da faixa nem rola a página', () => comLanding({}, async ({ page }) => {
  await page.$eval('.mesa-faixa', el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const medir = () => page.evaluate(() => ({ y: scrollY, alt: document.querySelector('.mesa-faixa').offsetHeight }));
  // na falha, mostra quem cresceu (texto, janela ou mesa), para achar a causa sem ter a máquina na mão
  const partes = () => page.evaluate(() => { const p = document.querySelector('.painel:not([hidden])'), h = s => Math.round(p.querySelector(s)?.getBoundingClientRect().height);
    return { texto: h('.texto'), janela: h('.janela'), mesa: Math.round(document.querySelector('.mesa').getBoundingClientRect().height) }; });
  const antes = await medir();
  for (const n of [2, 3, 4, 5, 6, 7, 8, 1]) { await page.click(peca(n)); await page.waitForTimeout(450); assert.deepEqual(await medir(), antes, `peça ${n}: ${JSON.stringify(await partes())}`); }
}));

test('computador estreito (1024px): cabe sem rolar para o lado', () => comLanding({ largura: 1024, altura: 768 }, async ({ page }) => {
  await page.click(peca(3));
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 1024);
  assert.ok(await page.$eval('.dica', el => el.getBoundingClientRect().right <= 1024));
}));

test('alargar a janela do tablet para o computador abre a primeira peça', () => comLanding(TABLET, async ({ page }) => {
  assert.deepEqual(await abertos(page), []);
  await page.setViewportSize({ width: 1300, height: 900 }); await page.waitForTimeout(200);
  assert.deepEqual(await abertos(page), ['painel-link']);
  await page.setViewportSize({ width: 900, height: 900 }); await page.waitForTimeout(200);
  assert.deepEqual(await abertos(page), ['painel-link'], 'estreitar não fecha o que estava aberto');
  await page.click(peca(1)); assert.deepEqual(await abertos(page), [], 'de volta à gaveta, clicar de novo fecha');
}));

test('tablet: clique abre, outra peça troca, a mesma de novo fecha', () => comLanding(TABLET, async ({ page }) => {
  await page.click(peca(1)); assert.deepEqual(await abertos(page), ['painel-link']);
  assert.deepEqual(await expandidas(page), soAberta(1));
  await page.click(peca(4)); assert.deepEqual(await abertos(page), ['painel-editar']);
  await page.click(peca(4)); assert.deepEqual(await abertos(page), []);
  assert.deepEqual(await expandidas(page), soAberta(0));
}));

test('tablet, teclado: Enter abre e Esc fecha devolvendo o foco', () => comLanding(TABLET, async ({ page }) => {
  await page.focus(peca(3)); await page.keyboard.press('Enter');
  assert.deepEqual(await abertos(page), ['painel-github']);
  await page.keyboard.press('Escape');
  assert.deepEqual(await abertos(page), []);
  assert.ok(await page.$eval(peca(3), el => el === document.activeElement), 'foco não voltou para a peça');
}));

test('tablet: abrir não faz a página pular', () => comLanding(TABLET, async ({ page }) => {
  await page.$eval('main .mesa', el => el.scrollIntoView({ block: 'start', behavior: 'instant' }));
  const antes = await page.evaluate(() => scrollY);
  await page.click(peca(1)); await page.waitForTimeout(500);
  assert.equal(await page.evaluate(() => scrollY), antes);
}));

test('sem JavaScript, os oito recursos aparecem', () => comLanding({ semJs: true }, async ({ page }) => {
  assert.equal((await abertos(page)).length, 8);
}));

test('celular 360px com a gaveta aberta não rola para o lado', () => comLanding({ largura: 360, altura: 740 }, async ({ page }) => {
  await page.click(peca(2)); await page.waitForTimeout(500);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= 360));
}));

test('depois dos botões, o Tab chega às peças', () => comLanding({}, async ({ page }) => {
  for (let i = 0; i < 5; i++) await page.keyboard.press('Tab');
  assert.ok(await page.$eval(peca(1), el => el === document.activeElement));
}));

test('a chamada para abrir o Studio aparece junto do botão', () => comLanding({}, async ({ page }) => {
  assert.match(await page.textContent('.acoes .abre'), /sem instalar/);
}));

test('STUDIO em destaque: maior que os secundários e legível no hover e no foco', () => comLanding({ menosMovimento: true }, async ({ page }) => {
  const area = sel => page.$eval(sel, e => e.offsetWidth * e.offsetHeight);
  assert.ok(await area('a.btn.studio') > 2 * await area('a.btn.sec'), 'maior que "Ver no GitHub"');
  assert.ok(await area('a.btn.studio') > 2 * await area('#atalho'), 'maior que "Instalar"');
  // o fundo é um degradê: o texto tem de ser legível em todas as paradas
  const ler = () => page.$eval('a.btn.studio', e => ({ cor: getComputedStyle(e).color, fundos: getComputedStyle(e).backgroundImage.match(/rgb\([^)]+\)/g) }));
  const parado = await ler();
  assert.equal(parado.fundos.length, 2); for (const f of parado.fundos) assert.ok(contraste(parado.cor, f) >= 4.5, JSON.stringify(parado));
  for (const agir of [() => page.hover('a.btn.studio'), async () => { await page.mouse.move(0, 0); await page.focus('.pular'); await page.keyboard.press('Tab'); }]) {
    await agir(); await page.waitForTimeout(300);
    const c = await ler();
    assert.notDeepEqual(c, parado, 'reage'); for (const f of c.fundos) assert.ok(contraste(c.cor, f) >= 4.5, JSON.stringify(c));
  }
}));

test('comparação: texto legível sobre o papel e sobre a coluna do Studio, também no celular', async () => {
  for (const largura of [1440, 360]) await comLanding({ largura }, async ({ page }) => {
    for (const sel of ['h2', 'h2 em', 'tbody th', 'td:nth-child(2)', 'td:nth-child(3)', 'p', 'a'].map(s => '#comparar ' + s))
      assert.ok(contraste(await page.$eval(sel, e => getComputedStyle(e).color), await fundoDe(page, sel)) >= 4.5, sel);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), largura);
  });
});

test('o título fica em três linhas em qualquer largura', async () => {
  for (const largura of [360, 390, 768, 1024, 1280, 1440]) await comLanding({ largura }, async ({ page }) => {
    await page.evaluate(() => document.fonts.ready);
    const r = await page.$eval('h1 .menor', e => { const g = document.createRange(); g.selectNodeContents(e); return [g.getBoundingClientRect().right, document.querySelector('header .heroi').getBoundingClientRect().right]; });
    assert.ok(r[0] <= r[1], `${largura}: ${r}`);
  });
});

// uma chave de @media sem fechar deixava a comparação, o "como foi feito" e o rodapé sem estilo no computador
test('comparação, "como foi feito" e rodapé têm estilo também no computador', () => comLanding({}, async ({ page }) => {
  const cor = (sel, p) => page.$eval(sel, (e, p) => getComputedStyle(e)[p], p);
  assert.equal(await cor('#comparar', 'backgroundColor'), 'rgb(255, 250, 246)');
  assert.notEqual(await cor('#comparar tbody td', 'backgroundColor'), 'rgba(0, 0, 0, 0)', 'coluna do Ingamen em destaque');
  assert.equal(await cor('#comparar table', 'borderCollapse'), 'collapse');
  assert.equal(await cor('#feito', 'paddingTop'), '120px');
  assert.notEqual(await cor('footer', 'backgroundColor'), 'rgba(0, 0, 0, 0)', 'rodapé');
}));

test('comparação: três ferramentas, com o que o Studio não faz e a data do levantamento', () => comLanding({}, async ({ page }) => {
  assert.deepEqual(await page.$$eval('#comparar thead th', ts => ts.map(t => t.textContent)), ['Ingamen Studio', 'Figma', 'Webflow']);
  const t = await page.textContent('#comparar');
  assert.match(t, /Editar em equipe, ao vivoNão/); assert.match(t, /dezembro de 2026/); assert.match(t, /sem ligação/);
  assert.equal(await page.getAttribute('#comparar a', 'href'), 'alternativa-ao-figma/');
}));

test('as peças dizem onde cada recurso funciona e o seu limite', () => comLanding({}, async ({ page }) => {
  const diz = async (p, re) => assert.match(await page.textContent(`#painel-${p}`), re);
  await diz('link', /JavaScript.*10 páginas por dia/s);
  await diz('capturar', /CAPTURAR.*No computador.*bloqueiam/s);
  await diz('github', /No computador.*HTML, CSS e JavaScript puros/s);
  await diz('textos', /português e inglês/);
  await diz('comparar', /zoom e a rolagem andam juntos/);
  await diz('imprimir', /centímetros.*300 dpi/s);
  assert.equal(await page.$('#navegar'), null, 'a seção virou a peça Capturar');
}));

test('sem as seções antigas', () => comLanding({}, async ({ page }) => {
  assert.equal(await page.$('section.recurso'), null); assert.equal(await page.$('#estudio'), null);
}));

// ===== segurar =====
const centro = async (page, sel) => { const b = await page.$eval(sel, el => { el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }); await page.mouse.move(b.x, b.y); };

test('segurar abre antes de soltar, e soltar não fecha', () => comLanding({}, async ({ page }) => {
  await centro(page, peca(1)); await page.mouse.down(); await page.waitForTimeout(700);
  assert.deepEqual(await abertos(page), ['painel-link'], 'não abriu segurando');
  await page.mouse.up(); await page.waitForTimeout(200);
  assert.deepEqual(await abertos(page), ['painel-link'], 'soltar fechou');
}));

test('soltar cedo conta como um clique só', () => comLanding({}, async ({ page }) => {
  await centro(page, peca(3)); await page.mouse.down(); await page.waitForTimeout(100); await page.mouse.up();
  await page.waitForTimeout(700);
  assert.deepEqual(await abertos(page), ['painel-github']);
}));

test('segurar não abre menu nem seleciona texto', () => comLanding({}, async ({ page }) => {
  const r = await page.$eval(peca(2), el => ({ seguiu: el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true })), sel: getComputedStyle(el).userSelect }));
  assert.equal(r.seguiu, false, 'menu do sistema não foi cancelado'); assert.equal(r.sel, 'none');
}));

test('peça aberta fica vermelha e legível', () => comLanding({}, async ({ page }) => {
  await page.click(peca(2)); await page.waitForTimeout(400);
  const r = await page.$eval(peca(2), el => ({ fundo: getComputedStyle(el.querySelector('.tinta')).backgroundColor, op: getComputedStyle(el.querySelector('.tinta')).transform, txt: getComputedStyle(el.querySelector('strong')).color, kj: getComputedStyle(el.querySelector('.kj')).color }));
  assert.equal(r.fundo, 'rgb(216, 52, 63)'); assert.notEqual(r.op, 'matrix(1, 0, 0, 0, 0, 0)', 'tinta vazia');
  assert.ok(contraste(r.txt, r.fundo) >= 4.5, `texto ${r.txt}`); assert.ok(contraste(r.kj, r.fundo) >= 3, `kanji ${r.kj}`);
}));

test('menos movimento: segurar ainda abre, sem animação', () => comLanding({ menosMovimento: true }, async ({ page }) => {
  await centro(page, peca(4)); await page.mouse.down(); await page.waitForTimeout(700);
  assert.deepEqual(await abertos(page), ['painel-editar']);
  assert.equal(await rodando(page), 0);
  await page.mouse.up();
}));

test('celular: segurar e soltar depois da página rolar abre a mesma peça', () => comLanding({ largura: 360, altura: 740, toque: true }, async ({ page }) => {
  const c = await page.$eval(peca(2), el => { el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [c] });
  await page.waitForTimeout(1200);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await page.waitForTimeout(500);
  assert.deepEqual(await abertos(page), ['painel-capturar']);
}));

test('as peças sobem com o mouse e com o foco', () => comLanding({}, async ({ page }) => {
  const tf = () => page.$eval(peca(3), el => getComputedStyle(el).transform);
  await page.$eval(peca(3), el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  const antes = await tf();
  await page.hover(peca(3)); await page.waitForTimeout(400);
  assert.notEqual(await tf(), antes, 'não subiu com o mouse');
}));

test('Esc longe das peças não fecha a gaveta nem puxa o foco', () => comLanding({}, async ({ page }) => {
  await page.click(peca(2));
  await page.focus('#feito a.link'); await page.keyboard.press('Escape');
  assert.deepEqual(await abertos(page), ['painel-capturar']);
  assert.ok(await page.$eval('#feito a.link', el => el === document.activeElement));
}));

// ===== ajustes depois do PR #4 =====

test('tablet: a gaveta anima a altura ao abrir, e não anima com menos movimento', async () => {
  await comLanding(TABLET, async ({ page }) => {
    await page.click(peca(2));
    assert.ok(await page.$eval('.gaveta', el => el.getAnimations().length > 0), 'gaveta não animou a altura');
  });
  await comLanding({ ...TABLET, menosMovimento: true }, async ({ page }) => {
    await page.click(peca(2));
    assert.equal(await page.$eval('.gaveta', el => el.getAnimations().length), 0);
  });
});

test('tablet: segurar a peça aberta esvazia o vermelho em vez de encher de novo', () => comLanding(TABLET, async ({ page }) => {
  await page.click(peca(2)); await page.waitForTimeout(400);
  await centro(page, peca(2)); await page.mouse.down(); await page.waitForTimeout(120);
  const escala = await page.$eval(`${peca(2)} .tinta`, el => new DOMMatrix(getComputedStyle(el).transform).d);
  assert.ok(escala > .5, `a tinta recomeçou do zero (${escala.toFixed(2)})`);
  await page.waitForTimeout(600); await page.mouse.up(); await page.waitForTimeout(200);
  assert.deepEqual(await abertos(page), [], 'segurar a peça aberta não fechou');
}));

test('celular: ao abrir fora da tela, a gaveta sobe até o topo', () => comLanding({ largura: 360, altura: 740 }, async ({ page }) => {
  await page.$eval(peca(4), el => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
  await page.click(peca(4)); await page.waitForTimeout(900);
  const topo = await page.$eval('#painel-editar', el => el.getBoundingClientRect().top);
  assert.ok(topo >= 0 && topo <= 120, `gaveta com o topo em ${topo}px`);
}));

test('sem JavaScript, a dica de segurar some', () => comLanding({ semJs: true }, async ({ page }) => {
  assert.equal(await page.isVisible('.dica'), false);
}));

test('prints com o tamanho declarado e a descrição do que mostram', () => comLanding({ semJs: true }, async ({ page }) => {
  for (const img of await page.$$('.painel img')) { await img.scrollIntoViewIfNeeded(); await page.waitForFunction(i => i.complete, img); }
  const r = await page.$$eval('.painel img', is => is.map(i => ({ src: i.getAttribute('src'), w: i.naturalWidth, h: i.naturalHeight, aw: +i.getAttribute('width'), ah: +i.getAttribute('height'), alt: i.alt })));
  for (const i of r) assert.deepEqual([i.w, i.h], [i.aw, i.ah], i.src);
  assert.doesNotMatch(r.map(i => i.alt).join(' '), /login|grupo selecionado/);
}));

// ===== criar atalho =====

// O navegador avisa que dá para criar o atalho com o evento beforeinstallprompt; aqui ele é imitado.
const oferecerAtalho = page => page.evaluate(() => {
  const e = new Event('beforeinstallprompt', { cancelable: true });
  e.prompt = () => { window.__pediu = (window.__pediu || 0) + 1; return Promise.resolve(); };
  e.userChoice = Promise.resolve({ outcome: 'accepted' });
  window.dispatchEvent(e);
});
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1';

test('"Instalar" está sempre à vista; com convite do navegador, pede; sem convite, explica o caminho', () => comLanding({}, async ({ page, erros }) => {
  assert.equal(await page.isVisible('#atalho'), true, 'aparece mesmo sem oferta do navegador');
  assert.match(await page.textContent('#atalho'), /Instalar/);
  await page.click('#atalho');
  assert.equal(await page.$eval('#atalho-ios', d => d.open), true, 'sem convite, abre a explicação');
  const visivel = await page.$$eval('#atalho-ios li', ls => ls.filter(l => l.offsetParent).map(l => l.textContent).join(' '));
  assert.match(visivel, /menu do navegador[\s\S]*Instalar/); assert.doesNotMatch(visivel, /Compartilhar na barra/);
  await page.click('#atalho-ios button');
  await oferecerAtalho(page);
  await page.click('#atalho');
  await page.waitForFunction(() => window.__pediu === 1);
  assert.equal(await page.$eval('#atalho-ios', d => d.open), false, 'com convite, quem responde é o navegador');
  assert.equal(await page.isVisible('#atalho'), true, 'continua à vista depois de pedir');
  await page.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  assert.equal(await page.isVisible('#atalho'), false, 'instalado: some');
  assert.deepEqual(erros, []);
}));

test('o "studio" do logo ocupa a largura de "ingamen" e o símbolo alinha com o topo do nome', () => comLanding({}, async ({ page }) => {
  const r = await page.evaluate(() => { const q = s => document.querySelector(s).getBoundingClientRect(); const ig = q('.cabeca .ig'), st = document.querySelector('.cabeca .st').firstChild, l = [...st.data].map((_, i) => { const g = document.createRange(); g.setStart(st, i); g.setEnd(st, i + 1); const c = g.getBoundingClientRect(); return { left: c.left, right: c.left + parseFloat(getComputedStyle(st.parentElement).fontSize) * .6, top: st.parentElement.getBoundingClientRect().top }; }), m = q('.cabeca .marca'); return { ig: [ig.left, ig.right, ig.top, ig.bottom], s: l[0].left, o: l[5].right, n: l.length, topoLetras: l[0].top, m: [m.top, m.bottom] }; });
  assert.equal(r.n, 6);
  const larg = r.ig[1] - r.ig[0];
  assert.ok(r.s >= r.ig[0] && r.s - r.ig[0] < larg * .04, 'o s começa junto do i');
  assert.ok(r.o <= r.ig[1] && r.ig[1] - r.o < larg * .05, 'o o termina junto do n');
  assert.ok(r.topoLetras >= r.ig[3], 'fica abaixo do nome');
  assert.ok(Math.abs(r.m[0] - r.ig[2]) < larg * .04 && r.m[1] <= r.ig[3] + 2, 'símbolo na altura de "ingamen", não centrado no bloco todo');
}));

test('"Instalar" fica ao lado do GitHub, com fundo próprio, texto legível e alvo de toque', () => comLanding({}, async ({ page }) => {
  await oferecerAtalho(page);
  const b = await page.$$eval('header.palco .botoes .btn', bs => bs.map(x => ({ id: x.id, alt: x.getBoundingClientRect().height, topo: x.getBoundingClientRect().top, cor: getComputedStyle(x).color, fundo: getComputedStyle(x).backgroundColor })));
  assert.deepEqual(b.map(x => x.id), ['atalho', '']);
  assert.equal(b[0].topo, b[1].topo, 'na mesma fileira no computador');
  for (const x of b) { assert.ok(x.alt >= 44, `alvo com ${x.alt}px`); assert.ok(contraste(x.cor, x.fundo) >= 4.5, 'texto do botão'); }
}));

test('cartões da capa: texto legível sobre o vermelho', () => comLanding({}, async ({ page }) => {
  const c = await page.$$eval('header.palco .lema', ls => ls.map(l => ({ t: l.textContent.trim(), cor: getComputedStyle(l).color, fundo: getComputedStyle(l).backgroundColor })));
  assert.deepEqual(c.map(x => x.t), ['Exporte CÓDIGO LIMPO', 'Livre-se de A.I SLOP']);
  for (const x of c) assert.ok(contraste(x.cor, x.fundo) >= 3, `${x.t} ${contraste(x.cor, x.fundo).toFixed(2)} (texto grande)`);
}));

test('"Instalar" no celular: cabe em 360px sem rolar para o lado', () => comLanding({ largura: 360, altura: 740 }, async ({ page }) => {
  await oferecerAtalho(page);
  assert.equal(await page.isVisible('#atalho'), true);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 360);
}));

test('no iPhone, "Instalar" explica o caminho pelo menu Compartilhar', () => comLanding({ largura: 390, altura: 844, toque: true, agente: IPHONE }, async ({ page }) => {
  assert.equal(await page.isVisible('#atalho'), true);
  await page.click('#atalho');
  assert.equal(await page.$eval('#atalho-ios', d => d.open), true);
  const visivel = await page.$$eval('#atalho-ios li', ls => ls.filter(l => l.offsetParent).map(l => l.textContent).join(' '));
  assert.match(visivel, /Compartilhar[\s\S]*Adicionar à Tela de Início/); assert.doesNotMatch(visivel, /três pontinhos/);
  await page.click('#atalho-ios button');
  assert.equal(await page.$eval('#atalho-ios', d => d.open), false);
}));

test('a landing diz que abre sem internet só depois da primeira visita', () => comLanding({}, async ({ page }) => {
  assert.match(await page.textContent('#feito'), /depois da primeira visita/);
}));
// Vídeos das gavetas. O Chromium do Playwright não toca H.264: play/pause viram marcações para o teste ver quem está tocando.
const espiarVideo = () => {
  HTMLMediaElement.prototype.play = function () { this.dataset.tocando = '1'; return Promise.resolve(); };
  HTMLMediaElement.prototype.pause = function () { delete this.dataset.tocando; };
};
const tocando = page => page.$$eval('.painel video', vs => vs.filter(v => v.dataset.tocando).map(v => v.closest('.painel').id));
// o IntersectionObserver avisa depois de um quadro ou dois: espera (até 2 s) a lista bater antes de comparar
const esperaTocando = async (page, lista) => {
  await page.waitForFunction(l => JSON.stringify([...document.querySelectorAll('.painel video')].filter(v => v.dataset.tocando).map(v => v.closest('.painel').id)) === JSON.stringify(l), lista, { timeout: 2000 }).catch(() => {});
  return tocando(page);
};
const verMesa = async page => { await page.$eval('.mesa-faixa', e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(150); };

test('cada gaveta tem um vídeo mudo, em loop, sem pré-carga, por cima do print', () => comLanding({}, async ({ page }) => {
  const vs = await page.$$eval('.painel', ps => ps.map(p => { const v = p.querySelector('.janela video'); return v && { id: p.id, src: v.getAttribute('src'),
    mudo: v.muted, loop: v.loop, inline: v.hasAttribute('playsinline'), preload: v.getAttribute('preload'), oculto: v.getAttribute('aria-hidden'), print: !!p.querySelector('.janela img') }; }));
  assert.equal(vs.filter(Boolean).length, 8);
  for (const v of vs) {
    assert.equal(v.src, `video/prontos/${v.id.replace('painel-', '')}.mp4`);
    assert.ok(fs.existsSync(path.join(raiz, v.src)), `falta ${v.src}`);
    assert.ok(v.mudo && v.loop && v.inline, v.id); assert.equal(v.preload, 'none'); assert.equal(v.oculto, 'true'); assert.ok(v.print, 'o print continua embaixo');
  }
}));

test('a gaveta aberta e à vista toca o seu vídeo; as outras ficam paradas', () => comLanding({ antes: espiarVideo }, async ({ page }) => {
  assert.deepEqual(await tocando(page), [], 'fora da vista ainda não toca');
  await verMesa(page);
  assert.deepEqual(await esperaTocando(page, ['painel-link']), ['painel-link']);
  await page.click(peca(2)); assert.deepEqual(await esperaTocando(page, ['painel-capturar']), ['painel-capturar']);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(150);
  assert.deepEqual(await esperaTocando(page, []), [], 'rolou para longe: para');
}));

test('celular: fechar a gaveta para o vídeo', () => comLanding({ largura: 390, altura: 844, antes: espiarVideo }, async ({ page }) => {
  await page.click(peca(3)); await page.waitForTimeout(400);
  assert.deepEqual(await esperaTocando(page, ['painel-github']), ['painel-github']);
  await page.click(peca(3)); await page.waitForTimeout(150);
  assert.deepEqual(await esperaTocando(page, []), []);
}));

test('menos movimento: nenhum vídeo toca sozinho, fica o print, e o botão de tocar funciona', () => comLanding({ menosMovimento: true, antes: espiarVideo }, async ({ page }) => {
  await verMesa(page); await page.click(peca(2)); await page.waitForTimeout(150);
  assert.deepEqual(await tocando(page), []);
  assert.ok(await page.isVisible('#painel-capturar img'));
  assert.equal(await page.getAttribute('#painel-capturar .toca', 'aria-label'), 'Tocar o vídeo: Capturar');
  await page.click('#painel-capturar .toca');
  assert.deepEqual(await esperaTocando(page, ['painel-capturar']), ['painel-capturar']);
  await page.click(peca(5)); assert.deepEqual(await esperaTocando(page, ['painel-textos']), ['painel-textos'], 'a escolha vale para as outras peças');
}));

test('o vídeo que toca sozinho pode ser pausado, e continua pausado na peça seguinte', () => comLanding({ antes: espiarVideo }, async ({ page }) => {
  await verMesa(page); await esperaTocando(page, ['painel-link']);
  const b = await page.$eval('#painel-link .toca', e => ({ nome: e.getAttribute('aria-label'), w: e.offsetWidth, h: e.offsetHeight }));
  assert.equal(b.nome, 'Pausar o vídeo: Link'); assert.ok(b.w >= 44 && b.h >= 44, 'alvo de toque');
  await page.focus('#painel-link .toca'); await page.keyboard.press('Enter');
  assert.deepEqual(await esperaTocando(page, []), []);
  await page.click(peca(3)); await page.waitForTimeout(150); assert.deepEqual(await tocando(page), []);
}));

test('sem JavaScript, o botão de tocar não aparece', () => comLanding({ semJs: true }, async ({ page }) => {
  assert.equal(await page.isVisible('#painel-link .toca'), false);
}));
