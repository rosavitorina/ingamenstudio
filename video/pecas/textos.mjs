// Peça "Textos": do Studio, o botão Textos abre todas as frases do site; reescreve uma, marca como revisada
// e aplica de volta no estúdio. Uso: node video/pecas/textos.mjs [--morgan ../morgan_site] [--quadros 0,60,300]
import { chromium } from 'playwright';
import path from 'node:path';
import { subirServidor } from '../../test/helpers/servidor.js';
import { raiz, args, capturarMorgan, estudioMorgan, camada, centro, cursor, onda, legenda, legendas, veu, veuLoop,
  trajeto, linear, suave, renderizar, PECA } from '../lib.mjs';

const FIM = 12.6;
const NOVO = 'ATENDIMENTO COM HORA MARCADA · SÃO JOSÉ';
const { morgan, quadros } = args();
const captura = capturarMorgan(morgan);
const srv = await subirServidor(raiz);
const browser = await chromium.launch();
const p = await estudioMorgan(browser, srv.url, captura, .56);

// O modo Textos no tema preto do Studio (a página ainda não tem tema escuro próprio: só neste vídeo)
const ESCURO = `body{background:#1c1a1b!important;color:#efe6e9;--tinta:#efe6e9;--tinta2:#b9a9ae}
  .linha{background:#2a2729!important;border-color:#3a3537!important;box-shadow:none!important}
  .linha.revisada{border-color:#e8799a!important;box-shadow:inset 3px 0 #e8799a!important}
  textarea{background:#1c1a1b!important;color:#fff!important;border-color:#4a4446!important}
  .previa{background:#231f21!important;color:#efe6e9}.previa.vazia{background:#231f2180!important;color:#9d8c91}
  header.topo{background:linear-gradient(90deg,#141213,#2a2729)!important}.vazio,.avisos{background:#2a2729!important;color:#efe6e9}`;
let textos = null;
const linhaAlvo = () => textos.evaluateHandle(() => [...document.querySelectorAll('.linha')].find(l => /ESTÚDIO EXCLUSIVO/i.test(l.querySelector('.orig')?.textContent)));
const centroDe = async (pg, fn) => { const h = await fn(); const r = await h.boundingBox(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; };

const curS = trajeto([[0, { x: 1000, y: 620 }], [.9, () => centro(p, '[data-act="textos"]')]]);
const curT = trajeto([
  [1.4, { x: 900, y: 120 }],
  [3.2, { x: 1000, y: 420 }],
  [3.8, () => centroDe(textos, async () => (await linhaAlvo()).asElement().$('textarea'))],
  [6.0, () => centroDe(textos, async () => (await linhaAlvo()).asElement().$('textarea'))],
  [6.5, () => centroDe(textos, async () => (await linhaAlvo()).asElement().$('input.rev'))],
  [7.4, () => centro(textos, '#aplicar')],
]);
const leg = legendas([[.4, 'Todas as frases do site num lugar só'], [3.6, 'Reescreva ao lado da original'], [7.2, 'Aplique no estúdio com um clique']]);

const feitos = new Set();
const uma = async (nome, t, t0, fn) => { if (t >= t0 && !feitos.has(nome)) { feitos.add(nome); await fn(); } };
let digitado = 0;
async function quadro(t) {
  await uma('abre', t, 1.0, async () => {
    [textos] = await Promise.all([p.waitForEvent('popup'), p.click('[data-act="textos"]')]);
    await textos.setViewportSize({ width: PECA.W, height: PECA.H });
    await textos.waitForSelector('.linha');
    await textos.addStyleTag({ content: ESCURO });
    await camada(textos, { fonte: 26 });
  });
  if (!textos || t >= 8.0) {
    // no Studio: antes de abrir e depois de aplicar (zoom no topo, onde a frase mudou)
    await uma('volta', t, 8.0, () => p.evaluate(() => { sel = [scr().els.find(e => /ATENDIMENTO/.test(e.p?.text || '')).id]; setZoom(2.2); render();
      const n = document.querySelector(`#els .el[data-id="${sel[0]}"]`).getBoundingClientRect(), v = vp.getBoundingClientRect();
      vp.scrollLeft += n.left - v.left - 90; vp.scrollTop += n.top - v.top - 140; }));
    const c = t >= 8 ? { x: -80, y: -80 } : await curS(t);
    await cursor(p, c.x, c.y, onda(t, .95, .5));
    const [txt, k] = leg(t); await legenda(p, txt, k);
    await veu(p, veuLoop(t, FIM));
    return p;
  }
  const c = await curT(t);
  // a lista desce até as frases da Morgan (as da tela de login de exemplo ficam para trás)
  if (t < 3.6) await textos.evaluate(([k]) => { const h = [...document.querySelectorAll('h2.arquivo')].find(h => /Captura/.test(h.textContent)); scrollTo(0, (h.getBoundingClientRect().top + scrollY - 110) * k); }, [suave(linear(t, [1.9, 3.2]))]);
  await uma('foco', t, 3.85, async () => { const ta = await (await linhaAlvo()).asElement().$('textarea'); await ta.click(); });
  const n = Math.floor(NOVO.length * linear(t, [4.0, 5.9]));
  if (n > digitado) { await textos.keyboard.type(NOVO.slice(digitado, n)); digitado = n; }
  await uma('revisa', t, 6.55, async () => { await (await (await linhaAlvo()).asElement().$('input.rev')).click(); });
  await uma('aplica', t, 7.5, () => textos.click('#aplicar'));
  await cursor(textos, c.x, c.y, [3.8, 6.5, 7.45].map(a => onda(t, a, .5)).find(v => v != null) ?? null);
  const [txt, k] = leg(t); await legenda(textos, txt, k);
  await veu(textos, 0);
  return textos;
}

await renderizar({ segundos: FIM, saida: path.join(raiz, 'video/prontos/textos.mp4'), amostras: quadros, crf: PECA.crf, largura: PECA.largura,
  desenhar: async t => quadro(t) });
await browser.close(); await srv.fechar();
