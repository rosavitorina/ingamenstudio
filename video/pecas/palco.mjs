// Palco dos vídeos das peças da landing: monta as janelas (o Studio e as páginas de verdade, em iframes), move a câmera,
// o cursor e a legenda, e grava. Cada roteiro (link.mjs, capturar.mjs...) só diz o que acontece em cada instante.
// Uso de qualquer roteiro: node video/pecas/<nome>.mjs [--morgan ../morgan_site] [--quadros 0,60,300]
import { chromium } from 'playwright';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { subirServidor } from '../../test/helpers/servidor.js';
import { raiz, args, capturarMorgan, entre, linear, suave, onda, renderizar } from '../lib.mjs';

export const JAN = { x: 50, y: 134, w: 1340, h: 640 }, CENA = { w: 1675, h: 800 }, MIN = JAN.w / CENA.w;
export const INTEIRA = { x: CENA.w / 2, y: CENA.h / 2, s: MIN };   // a janela toda à vista
const FORA = { x: 2600, y: 700 };

// Câmera: o ponto {x, y} da cena no meio da janela, com escala s, sem nunca mostrar além da borda da cena
const camera = ({ x, y, s }) => ({ s,
  tx: Math.min(0, Math.max(JAN.w - CENA.w * s, JAN.w / 2 - x * s)),
  ty: Math.min(0, Math.max(JAN.h - CENA.h * s, JAN.h / 2 - y * s)) });

// Valor no tempo: [[t, valor | async () => valor], ...]; entre duas chaves anda suave. Um valor em função é resolvido só
// quando a chave anterior começa (a posição de um elemento pode mudar antes disso) e tentado de novo se ainda não existe.
function trilha(chaves) {
  const res = new Map(); let ultimo = null;
  const pega = async i => {
    if (!res.has(i)) { const v = chaves[i][1]; try { res.set(i, typeof v === 'function' ? await v() : v); } catch { return ultimo; } }
    return res.get(i);
  };
  return async t => {
    let i = 0; while (i < chaves.length - 1 && t >= chaves[i + 1][0]) i++;
    const a = await pega(i); if (i === chaves.length - 1 || t < chaves[0][0]) return (ultimo = a);
    const b = await pega(i + 1) || a, k = entre(t, [chaves[i][0], chaves[i + 1][0]]);
    return (ultimo = Object.fromEntries(Object.keys(a).map(c => [c, a[c] + (b[c] - a[c]) * k])));
  };
}

export async function abrirPalco({ preparar } = {}) {
  const { morgan, quadros } = args();
  const srv = await subirServidor(raiz), site = await subirServidor(morgan);
  const browser = await chromium.launch();
  const p = await browser.newPage({ viewport: { width: 1440, height: 810 } });
  const erros = []; p.on('pageerror', e => erros.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem('importella:tema', 'grafite'); } catch {} });
  if (preparar) await preparar(p);
  await p.goto(srv.url + '/video/pecas/palco.html');
  await p.evaluate(() => Promise.all([document.fonts.load('800 60px Mincho'), document.fonts.load('400 60px Dela')]));
  const altos = {}, nomes = [];

  const palco = {
    p, srv, site, morgan,
    async janela(nome, op = {}) {
      altos[nome] = await p.evaluate(o => window.novaJanela(o), { nome, ...op }); nomes.push(nome);
      if (!op.url) return null;
      const f = await (await p.waitForSelector(`#j-${nome} iframe`, { state: 'attached' })).contentFrame();
      await f.waitForLoadState('load'); return f;
    },
    // O Studio com uma tela vazia, sem avisos por cima
    async estudio(nome = 'estudio') {
      const f = await palco.janela(nome, { url: srv.url + '/editor-telas/' });
      await f.waitForSelector('body[data-pronto]', { state: 'attached' });
      await f.addStyleTag({ content: '#toast{display:none!important}' });
      await f.evaluate(() => { scr().els.length = 0; sel = []; commit(); render(); });
      return f;
    },
    // laço no lugar do waitForFunction, que não anda dentro de um iframe de outro endereço
    async espera(f, fn, arg) { for (let i = 0; i < 150; i++) { if (await f.evaluate(fn, arg)) return; await p.waitForTimeout(100); } throw new Error('não ficou pronto: ' + fn); },
    // O clique vai direto no elemento: com a câmera aproximada, ele pode estar fora do palco para o mouse de verdade
    clicar: (f, sel) => f.evaluate(s => document.querySelector(s).click(), sel),
    // Centro (ou fração fx, fy) de um elemento de uma janela, em px da cena
    no: (nome, f, sel, fx = .5, fy = .5) => async () => {
      const r = await f.evaluate(([s, fx, fy]) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.left + r.width * fx, y: r.top + r.height * fy }; }, [sel, fx, fy]);
      if (!r) throw new Error('não achei ' + sel); return { x: r.x, y: r.y + altos[nome] };
    },
    // O mesmo, para uma página dentro de outra (o projeto rodando na prévia interativa do Studio)
    noFundo: (nome, topo, f, sel) => async () => {
      let pt = await f.evaluate(s => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
      for (; f !== topo; f = f.parentFrame()) pt = await (await f.frameElement()).evaluate((e, p) => { const r = e.getBoundingClientRect(), k = r.width / e.offsetWidth; return { x: r.left + p.x * k, y: r.top + p.y * k }; }, pt);
      return { x: pt.x, y: pt.y + altos[nome] };
    },
    perto: (ponto, s, dx = 0, dy = 0) => async () => { const c = await ponto(); return { x: c.x + dx, y: c.y + dy, s }; },

    /* fim: segundos · capa: instante do print que fica no lugar do vídeo · mostra: [[t, janela]] · falas: [[t, html]]
       cam: [[t, {x,y,s}]] · cursor: [[t, {x,y} | null]] (cena da janela à vista; null = fora) · cliques: [t]
       acoes: [[t, async fn]] (uma vez cada) · cada: async t => {...} · carimbos: [t] · extra: t => estilos do palco
       arrastos: [[aperta, solta]]: o mouse de verdade segue o cursor (as guias do Studio aparecem); a câmera fica parada neles */
    async gravar({ nome, fim, capa, mostra, falas, cam, cursor, cliques = [], acoes = [], cada, carimbos = [], arrastos = [], extra }) {
      const tCam = trilha(cam), tCur = trilha(cursor.map(([t, v]) => [t, v ?? FORA])), feitas = new Set(); let segura = false;
      const passo = async t => {
        for (const [i, [t0, fn]] of acoes.entries()) if (t >= t0 && !feitas.has(i)) { feitas.add(i); await fn(); }
        if (cada) await cada(t);
        const iJ = mostra.findLastIndex(([t0]) => t >= t0), [tJ, atual] = mostra[iJ], kJ = iJ ? linear(t, [tJ, tJ + .45]) : 1;
        const c = camera(await tCam(t)), pt = await tCur(t), cx = JAN.x + c.tx + pt.x * c.s, cy = JAN.y + c.ty + pt.y * c.s;
        const kO = cliques.map(a => onda(t, a, .5)).find(v => v != null) ?? null;
        const fala = falas.findLast(([t0]) => t >= t0), kF = fala ? linear(t, [fala[0], fala[0] + .28]) : 0;
        const car = carimbos.find(a => t >= a && t < a + 1), kC = car != null ? linear(t, [car, car + .14]) : 0;
        const anterior = iJ ? mostra[iJ - 1][1] : null, q = {};
        for (const n of nomes) {
          const eh = n === atual, sai = n === anterior && kJ < 1;
          q['#j-' + n] = { visibility: eh || sai ? 'visible' : 'hidden', zIndex: eh ? 2 : 1, transform: eh && kJ < 1 ? `translateY(${(1 - suave(kJ)) * 700}px)` : 'none' };
          if (eh) q[`#j-${n} .cena`] = { transform: `translate(${c.tx}px, ${c.ty}px) scale(${c.s})` };
        }
        await p.evaluate(q => window.aplicar(q), { ...q,
          '#fala': { html: fala ? fala[1] : '', opacity: kF, transform: `translateY(${(1 - suave(kF)) * -26}px)` },
          '#cur': { transform: `translate(${cx}px, ${cy}px) scale(${kO != null && kO < .3 ? 1 - .16 * Math.sin(kO / .3 * Math.PI) : 1})` },
          '#onda': { opacity: kO == null ? 0 : 1 - kO, transform: `translate(${cx}px, ${cy}px) scale(${.3 + 1.2 * (kO ?? 0)})` },
          '#carimbo': { opacity: car != null ? kC * (1 - linear(t, [car + .85, car + 1])) : 0, transform: `translate(-50%, -50%) rotate(-7deg) scale(${1.9 - .9 * kC})` },
          '#clarao': { opacity: car != null ? .7 * (1 - linear(t, [car, car + .3])) : 0 },
          '#veu': { opacity: Math.max(1 - linear(t, [0, .25]), linear(t, [fim - .35, fim])) },
          ...(extra ? extra(t) : {}) });
        const arr = arrastos.some(([a, b]) => t >= a && t < b);
        if (arr || segura) await p.mouse.move(cx, cy);
        if (arr && !segura) { await p.mouse.down(); segura = true; } else if (!arr && segura) { await p.mouse.up(); segura = false; }
        if (erros.length) throw new Error('erro na página: ' + erros.join('; '));
        return p;
      };
      const saida = path.join(raiz, `video/prontos/${nome}.mp4`);
      let andou = 0;   // com --quadros, a história anda em passos de 0,1 s entre as amostras
      await renderizar({ segundos: fim, saida, amostras: quadros, crf: 27, largura: 1280,
        desenhar: async t => { if (quadros) for (; andou < t; andou += .1) await passo(andou); return passo(t); } });
      if (!quadros) spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', String(capa), '-i', saida, '-frames:v', '1', '-q:v', '4', path.join(raiz, `docs/prints/${nome}.jpg`)], { stdio: 'inherit' });
      await browser.close(); await srv.fechar(); await site.fechar();
    },
  };
  return palco;
}

// Quanto de um texto já foi digitado no instante t
export const digitado = (txt, t, janela) => txt.slice(0, Math.round(txt.length * linear(t, janela)));
// Troca o texto de um elemento do Studio: apaga o antigo em [a0, a1] e escreve o novo em [b0, b1]
export const reescrever = (f, id, de, para, t, apaga, escreve) => f.evaluate(([id, txt]) => {
  const e = byId(id); if (e.p.text !== txt) { e.p.text = txt; delete e.p.html; e.p.nowrap = true; sel = [id]; render(); }
}, [id, t < escreve[0] ? de.slice(0, Math.ceil(de.length * (1 - linear(t, apaga)))) || ' ' : digitado(para, t, escreve) || ' ']);
// A página da Morgan sem o botão de administração (só ela usa; no vídeo atrapalha)
export function capturarMorganLimpa(pasta) {
  const c = capturarMorgan(pasta), els = c.screen.els, b = els.find(e => e.kind === 'text' && /gerenciar conte/i.test(e.p.text));
  if (b) c.screen.els = els.filter(e => !(e.x >= b.x - 45 && e.x + e.w <= b.x + b.w + 45 && e.y >= b.y - 25 && e.y + e.h <= b.y + b.h + 25));
  return c;
}
// O degradê prateado do título da Morgan indo para o rosa (k: 0→1)
export const tituloRosa = (f, id, k) => f.evaluate(([id, k]) => {
  const el = byId(id), mix = (a, b) => a.map((v, i) => Math.round(v + (b[i] - v) * k));
  const ponta = `rgb(${mix([124, 121, 150], [200, 40, 90])})`, meio = `rgb(${mix([246, 245, 255], [255, 150, 185])})`;
  el.p.fill = { ...el.p.fill, css: `linear-gradient(135deg, ${ponta} 0%, ${meio} 50%, ${ponta} 100%) 0% 0% / auto repeat` }; renderStage();
}, [id, k]);
export { entre, linear, suave };
