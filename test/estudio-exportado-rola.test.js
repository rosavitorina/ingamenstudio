import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { abrirEstudio } from './helpers/estudio.js';

// O HTML exportado ajusta a tela pela largura da janela e rola na altura. A barra de rolagem fica visível no teste
// (semPadrao), porque ela tira largura da página.
let browser, page, html;
before(async () => {
  ({ browser, page } = await abrirEstudio({ semPadrao: ['--hide-scrollbars'] }));
  html = await page.evaluate(() => {
    const tela = (id, w, h, link) => ({ id, name: id, w, h, fill: { type: 'solid', c1: '#ffffff' }, els: [], link });
    project = { name: 'Site', screens: [tela('comprida', 1440, 5000, 'outra'), tela('outra', 1440, 4000, 'baixa'), tela('baixa', 390, 500, 'comprida')] };
    for (const s of project.screens) { cur = s.id; addAt('c:btn', s.w / 2, s.h - 60); byId(sel[0]).p.link = s.link; delete s.link; }
    return Object.fromEntries(project.screens.map(s => [s.id, exportHTML(s.id)]));
  });
});
after(() => browser?.close());

const medir = p => p.evaluate(() => {
  const r = document.querySelector('.screen:not([hidden])').getBoundingClientRect(), d = document.documentElement;
  return { id: document.querySelector('.screen:not([hidden])').id, x: r.left, topo: r.top + scrollY, w: r.width, h: r.height, janela: d.clientWidth, altura: d.clientHeight, barra: innerWidth - d.clientWidth, rolagem: d.scrollHeight, rolaX: d.scrollWidth - d.clientWidth, y: scrollY };
});
const perto = (a, b, msg) => assert.ok(Math.abs(a - b) <= 1.5, `${msg}: ${a} e ${b}`);
async function abrir(inicio, width, height, opcoes, fn){
  const p = await browser.newPage({ viewport: { width, height }, ...opcoes }), erros = [];
  p.on('pageerror', e => erros.push(e.message));
  try { await p.setContent(html[inicio]); await fn(p); assert.deepEqual(erros, []); } finally { await p.close(); }
}
function ocupaALargura(m, alturaTela){
  perto(m.w, m.janela, 'ocupa a largura da janela'); perto(m.x, 0, 'sem corte à esquerda'); perto(m.topo, 0, 'começa no topo');
  perto(m.h, alturaTela * m.w / 1440, 'mantém a proporção'); perto(m.rolagem, m.h, 'a rolagem acaba junto com a página');
  assert.equal(m.rolaX, 0, 'não rola para o lado');
}

test('página comprida no computador: ocupa a largura e rola até o fim', () => abrir('comprida', 1440, 900, {}, async p => {
  const m = await medir(p); ocupaALargura(m, 5000);
  assert.ok(m.barra > 0, 'a barra de rolagem aparece');
  await p.mouse.move(700, 400); await p.mouse.wheel(0, 99999);
  await p.waitForFunction(() => scrollY + document.documentElement.clientHeight >= document.documentElement.scrollHeight - 2);
}));

test('janela maior que a página: tamanho real, centralizada na largura', () => abrir('comprida', 1920, 900, {}, async p => {
  const m = await medir(p); perto(m.w, 1440, 'não amplia'); perto(m.x, (m.janela - 1440) / 2, 'no meio'); perto(m.rolagem, 5000, 'rola a altura toda');
}));

test('página comprida no celular: encolhe até a largura do aparelho e rola', () => abrir('comprida', 390, 844, { isMobile: true, hasTouch: true }, async p => {
  const m = await medir(p); assert.equal(m.janela, 390); ocupaALargura(m, 5000);
}));

test('tela que cabe na janela: fica no centro, sem barra de rolagem', () => abrir('baixa', 1200, 900, {}, async p => {
  const m = await medir(p); perto(m.w, 390, 'tamanho real'); perto(m.x, 405, 'centro na largura'); perto(m.topo, 200, 'centro na altura');
  assert.equal(m.barra, 0); assert.equal(m.rolagem, m.altura);
}));

test('trocar de tela volta ao topo e refaz o ajuste', () => abrir('comprida', 1200, 900, {}, async p => {
  await p.click('.screen:not([hidden]) [data-go]');   // o botão fica no fim: o clique rola até ele
  let m = await medir(p); assert.equal(m.id, 's-outra'); assert.equal(m.y, 0); ocupaALargura(m, 4000);
  await p.click('.screen:not([hidden]) [data-go]');
  m = await medir(p); assert.equal(m.id, 's-baixa'); assert.equal(m.barra, 0); perto(m.topo, 200, 'centro na altura');
  await p.click('.screen:not([hidden]) [data-go]');
  m = await medir(p); assert.equal(m.id, 's-comprida'); ocupaALargura(m, 5000);
}));

test('mudar o tamanho da janela refaz o ajuste', () => abrir('comprida', 1440, 900, {}, async p => {
  await p.setViewportSize({ width: 800, height: 600 });
  await p.waitForFunction(() => document.querySelector('.screen:not([hidden])').getBoundingClientRect().width <= 800);
  ocupaALargura(await medir(p), 5000);
}));
