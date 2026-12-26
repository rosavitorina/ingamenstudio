// Peça "Studio": arrastar com guias, esticar pela alça, trocar a cor e o texto e exportar o HTML limpo.
// Uso: node video/pecas/estudio.mjs [--morgan ../morgan_site] [--quadros 0,60,300]
import { chromium } from 'playwright';
import path from 'node:path';
import { subirServidor } from '../../test/helpers/servidor.js';
import { raiz, args, capturarMorgan, estudioMorgan, centroEl, centro, cursor, onda, legenda, legendas, veu, veuLoop,
  trajeto, linear, renderizar, PECA } from '../lib.mjs';

const FIM = 13.4;
const { morgan, quadros } = args();
const captura = capturarMorgan(morgan);
const srv = await subirServidor(raiz);
const browser = await chromium.launch();
const p = await estudioMorgan(browser, srv.url, captura);
// as peças pelo conteúdo (os ids mudam a cada captura): o @, o ícone do Instagram ao lado dele e o título
const [HANDLE, ICONE, TITULO] = await p.evaluate(() => {
  const els = scr().els, h = els.find(e => e.kind === 'text' && /^@_morgan/.test(e.p.text));
  const ic = els.filter(e => e.kind === 'svg' && e.w < 80 && Math.abs(e.y + e.h / 2 - (h.y + h.h / 2)) < 30 && e.x < h.x).sort((a, b) => b.x - a.x)[0];
  return [h.id, ic.id, els.find(e => e.kind === 'text' && /^m\s+o\s+r/.test(e.p.text)).id];
});

let inicioHandle;
const cur = trajeto([
  [0, { x: 1000, y: 640 }],
  [.9, async () => (inicioHandle = await centroEl(p, HANDLE))],
  [1.3, () => inicioHandle],
  [2.1, () => ({ x: inicioHandle.x - 190, y: inicioHandle.y + 30 })],
  [2.8, async () => ({ x: inicioHandle.x - (await p.evaluate(([id]) => byId(id).x + byId(id).w / 2 - scr().w / 2, [HANDLE])) * zoomDe(), y: inicioHandle.y })],
  [3.4, async () => centroEl(p, ICONE)],
  [3.7, async () => centro(p, '#overlay .hd[data-dir="se"]')],
  [4.6, async () => { const c = await centro(p, '#overlay .hd[data-dir="se"]'); return { x: c.x + 34, y: c.y + 34 }; }],
  [5.4, async () => centroEl(p, TITULO, .45, .5)],
  [6.2, async () => centro(p, '#right [data-k="p.fill.css"]')],
  [7.6, async () => centroEl(p, HANDLE, .5, .5)],
  [10.1, async () => centro(p, '[data-act="export"]')],
  [12.9, async () => centro(p, '[data-act="export"]')],
]);
let zoomAtual = .56; const zoomDe = () => zoomAtual;
const leg = legendas([[.5, 'Arraste: as guias mostram o meio'], [3.3, 'Estique pela alça'], [5.2, 'Troque cores e textos'], [10, 'Exporte o HTML limpo']]);

const feitos = new Set();
const uma = async (nome, t, t0, fn) => { if (t >= t0 && !feitos.has(nome)) { feitos.add(nome); await fn(); } };
let segurando = false;
async function quadro(t) {
  zoomAtual = await p.evaluate(() => zoom);
  const c = await cur(t);
  // arrastar o @ até o meio da tela (as guias inteligentes aparecem sozinhas)
  await uma('down1', t, 1.3, async () => { await p.mouse.down(); segurando = true; });
  await uma('up1', t, 3.05, async () => { await p.mouse.up(); segurando = false; });
  // esticar o ícone pela alça do canto
  await uma('selIcone', t, 3.25, async () => { await p.evaluate(id => { sel = [id]; render(); }, ICONE); });
  await uma('down2', t, 3.7, async () => { await p.mouse.down(); });
  await uma('up2', t, 4.75, async () => { await p.mouse.up(); });
  // cor do título: clica no título, depois na cor do inspetor; a cor muda de branco para rosa
  await uma('selTitulo', t, 5.45, async () => { await p.evaluate(id => { sel = [id]; render(); }, TITULO); await p.evaluate(() => document.querySelector('#right [data-k="p.fill.css"]')?.scrollIntoView({ block: 'center' })); });
  // o título é um degradê prateado recortado nas letras: o brilho do meio vira rosa
  if (t >= 6.3 && t < 7.4) await p.evaluate(([k, id]) => {
    const el = byId(id), mix = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
    const ponta = `rgb(${mix([124, 121, 150], [116, 27, 47])})`, meio = `rgb(${mix([246, 245, 255], [232, 121, 154])})`;
    el.p.fill = { ...el.p.fill, css: `linear-gradient(135deg, ${ponta} 0%, ${meio} 50%, ${ponta} 100%) 0% 0% / auto repeat` }; renderStage();
    const f = document.querySelector('#right [data-k="p.fill.css"]'); if (f) f.value = el.p.fill.css;
  }, [linear(t, [6.3, 7.2]), TITULO]);
  // texto: abre o @ para editar e digita outro nome
  await uma('edita', t, 7.7, async () => { await p.evaluate(id => { sel = [id]; render(); editarTexto(document.querySelector(`#els .el[data-id="${id}"]`), byId(id)); }, HANDLE); });
  const NOVO = '@_seu.estudio';
  const n = Math.floor(NOVO.length * linear(t, [8, 9.4]));
  if (t >= 8 && t < 9.6) { const ja = await p.evaluate(() => window.__digitado || 0); if (n > ja) { await p.keyboard.type(NOVO.slice(ja, n)); await p.evaluate(n => { window.__digitado = n; }, n); } }
  await uma('fimTexto', t, 9.6, async () => { await p.mouse.click(1380, 760); });
  await uma('exporta', t, 10.15, async () => { await p.evaluate(() => showExport()); });
  await p.mouse.move(c.x, c.y);   // depois dos cliques: um soltar do mouse vale onde ele estava
  const ondas = [[1.25], [3.4], [5.4], [6.2], [7.65], [10.1]].map(([a]) => onda(t, a, .5)).find(v => v != null) ?? null;
  await cursor(p, c.x, c.y, segurando ? null : ondas);
  const [txt, k] = leg(t); await legenda(p, txt, k);
  await veu(p, veuLoop(t, FIM));
  return p;
}

await renderizar({ segundos: FIM, saida: path.join(raiz, 'video/prontos/estudio.mp4'), amostras: quadros, crf: PECA.crf, largura: PECA.largura,
  desenhar: async t => quadro(t) });
await browser.close(); await srv.fechar();
