// Peça "Precisão": réguas em cm, puxar uma guia da régua, a peça grudar nela, agrupar, malha e linhas do meio.
// Uso: node video/pecas/reguas.mjs [--morgan ../morgan_site] [--quadros 0,60,300]
import { chromium } from 'playwright';
import path from 'node:path';
import { subirServidor } from '../../test/helpers/servidor.js';
import { raiz, args, capturarMorgan, estudioMorgan, centroEl, centro, cursor, onda, legenda, legendas, veu, veuLoop,
  trajeto, linear, renderizar, PECA } from '../lib.mjs';

const FIM = 13.6;
const { morgan, quadros } = args();
const captura = capturarMorgan(morgan);
const srv = await subirServidor(raiz);
const browser = await chromium.launch();
const p = await estudioMorgan(browser, srv.url, captura, .52);
const [HANDLE, TITULO, TATTOO] = await p.evaluate(() => {
  const els = scr().els, txt = re => els.find(e => e.kind === 'text' && re.test(e.p.text)).id;
  return [txt(/^@_morgan/), txt(/^m\s+o\s+r/), txt(/^t\s+a\s+t/)];
});
// a guia nasce na régua da esquerda, na altura do @, e para na borda esquerda do título
const naRegua = async () => { const r = await p.$eval('.ruler.left', e => e.getBoundingClientRect().toJSON()); const h = await centroEl(p, HANDLE); return { x: r.left + r.width / 2, y: h.y }; };
const bordaTitulo = async () => { const c = await centroEl(p, TITULO, 0, .5); const h = await centroEl(p, HANDLE); return { x: c.x, y: h.y }; };
let pegaHandle;
const cur = trajeto([
  [0, { x: 1000, y: 620 }],
  [.9, () => centro(p, '#rulOn')],
  [1.6, () => centro(p, '#rulUnit')],
  [2.4, naRegua],
  [3.5, bordaTitulo],
  [4.1, async () => (pegaHandle = await centroEl(p, HANDLE, .5, .5))],
  [5.3, async () => {   // a borda esquerda do @ chega 3px antes da guia de verdade: o resto o ímã faz
    const e = await centroEl(p, HANDLE, 0, .5);
    const gx = await p.evaluate(() => { const g = scr().guides.at(-1); return document.getElementById('els').getBoundingClientRect().left + g.pos * zoom; });
    return { x: pegaHandle.x - (e.x - gx) + 3, y: pegaHandle.y };
  }],
  [5.9, () => centroEl(p, TITULO, .3, .5)],
  [6.4, () => centroEl(p, TATTOO, .6, .5)],
  [7.6, () => centro(p, '#gridOn')],
  [8.2, () => centro(p, '#gridSize')],
  [10.3, () => centro(p, '#midOn')],
  [12, () => centro(p, '#midOn')],
]);
const leg = legendas([[.5, 'Réguas em px, cm ou polegadas'], [2.3, 'Puxe guias da régua'], [4.0, 'As peças grudam nas guias'],
  [5.8, 'Agrupe com Ctrl+G'], [7.5, 'Malha para alinhar tudo'], [10.2, 'Linhas do meio da tela']]);

const feitos = new Set();
const uma = async (nome, t, t0, fn) => { if (t >= t0 && !feitos.has(nome)) { feitos.add(nome); await fn(); } };
let segurando = false;
async function quadro(t) {
  const c = await cur(t);
  await uma('reguas', t, .95, () => p.click('#rulOn'));
  await uma('cm', t, 1.65, () => p.selectOption('#rulUnit', 'cm'));
  await uma('down1', t, 2.4, async () => { await p.mouse.move(c.x, c.y); await p.mouse.down(); segurando = true; });
  await uma('up1', t, 3.6, async () => { await p.mouse.up(); segurando = false; });
  await uma('down2', t, 4.15, async () => { await p.mouse.move(c.x, c.y); await p.mouse.down(); segurando = true; });
  await uma('up2', t, 5.5, async () => { await p.mouse.up(); segurando = false; });
  await uma('sel1', t, 5.9, () => p.evaluate(id => { sel = [id]; render(); }, TITULO));
  await uma('sel2', t, 6.4, () => p.evaluate(ids => { sel = ids; render(); }, [TITULO, TATTOO]));
  await uma('grupo', t, 6.9, () => p.keyboard.press('Control+g'));
  await uma('malha', t, 7.65, () => p.click('#gridOn'));
  if (t >= 8.3 && t < 10) await p.evaluate(v => { const i = document.getElementById('gridSize'); if (i.value !== String(v)) { i.value = v; renderStage(); } }, Math.round((8 + 24 * linear(t, [8.4, 9.6])) / 4) * 4);
  await uma('meioOff', t, 10.35, () => p.click('#midOn'));
  await uma('meioOn', t, 11.1, () => p.click('#midOn'));
  await p.mouse.move(c.x, c.y);
  const clique = [.9, 1.6, 2.35, 4.1, 5.9, 6.4, 7.6, 10.3, 11.05].map(a => onda(t, a, .5)).find(v => v != null) ?? null;
  await cursor(p, c.x, c.y, segurando ? null : clique);
  const [txt, k] = leg(t); await legenda(p, txt, k);
  await veu(p, veuLoop(t, FIM));
  return p;
}

await renderizar({ segundos: FIM, saida: path.join(raiz, 'video/prontos/reguas.mp4'), amostras: quadros, crf: PECA.crf, largura: PECA.largura,
  desenhar: async t => quadro(t) });
await browser.close(); await srv.fechar();
