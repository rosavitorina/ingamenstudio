// Vídeo "Navegar e capturar": o favorito CAPTURAR no site da Morgan (uma aba que só existe depois do clique) e, depois,
// um projeto do GitHub (video/exemplo-ramen) usado dentro do Studio. O Hanko carimba cada captura.
// As capturas são de verdade: a mesma função do favorito e a mesma prévia interativa. Só a barra do navegador é desenho,
// e a resposta do GitHub é simulada com os arquivos da pasta.
// Uso: node video/navegar.mjs [--morgan ../morgan_site] [--quadros 0,60,300]
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { subirServidor } from '../test/helpers/servidor.js';
import { simularGithub } from '../test/helpers/github.js';
import { raiz, args, camada, cursor, onda, trajeto, entre, linear, queda, congelarDesde, renderizar } from './lib.mjs';

const FIM = 24.6;
// instantes dos cliques e das trocas de cena (segundos)
const S = { entra: 2.1, rola: [2.9, 3.7], artes: 4.4, desce: [5, 6], cap: 7, sai: 9 };
const E = { entra: 9, pega: 10.8, solta: 12.1, sai: 13.4 };
const G = { entra: 13.4, ing: [14.9, 15.7, 16.5, 17.3], cap: 18.4, fecha: 20.1, sai: 21.9 };

const { morgan, quadros } = args();
const { capturaPagina } = vm.runInNewContext(fs.readFileSync(path.join(raiz, 'editor-telas/captura.js'), 'utf8') + ';({capturaPagina})');
const srv = await subirServidor(raiz), site = await subirServidor(morgan);
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const erros = []; p.on('pageerror', e => erros.push(e.message));
await p.addInitScript(() => { try { localStorage.setItem('importella:tema', 'grafite'); } catch {} });
const arq = f => fs.readFileSync(path.join(raiz, 'video/exemplo-ramen', f), 'utf8');
await simularGithub(p, { dono: 'ramen', nome: 'ramen-da-lua', repo: Object.fromEntries(['index.html', 'estilo.css', 'tigela.js'].map(f => [f, arq(f)])) });
await p.goto(srv.url + '/video/navegar.html');
await camada(p, { cursor: true });
await p.addStyleTag({ content: '#vCur{width:56px;height:56px}#vOnda{width:110px;height:110px;margin:-55px 0 0 -55px;border-width:5px}#vLeg{display:none}' });

const quadroDe = async (jan, url) => {
  await p.evaluate(([j, u]) => { const f = document.createElement('iframe'); f.src = u; document.getElementById(j).append(f); }, [jan, url]);
  return (await p.waitForSelector(`#${jan} iframe`, { state: 'attached' })).contentFrame();
};
const estudio = async jan => {
  const f = await quadroDe(jan, srv.url + '/editor-telas/');
  await f.waitForSelector('body[data-pronto]', { state: 'attached' });
  await f.evaluate(() => { scr().els.length = 0; sel = []; commit(); render(); });
  return f;
};
// evaluate em laço: o waitForFunction não anda dentro de um iframe de outro endereço
const espera = async (f, fn) => { for (let i = 0; i < 100; i++) { if (await f.evaluate(fn)) return; await p.waitForTimeout(100); } throw new Error('não ficou pronto: ' + fn); };
const fSite = await quadroDe('jSite', site.url + '/');
await espera(fSite, () => typeof showPage === 'function' && document.readyState === 'complete');
await fSite.addStyleTag({ content: '#adminAccess{display:none!important}html{scroll-behavior:auto!important}' });
const fEst = await estudio('jEst'), fGit = await estudio('jGit');
await fGit.evaluate(async () => { GH.g = null; showGithub(); });
await fGit.fill('#ghRepo', 'ramen/ramen-da-lua'); await fGit.click('[data-act=ghlist]', { force: true });
await fGit.waitForSelector('#ghOut input[data-p]', { state: 'attached' });
await fGit.evaluate(() => abrirInterativo(GH.g, 'index.html'));
await espera(fGit, () => INTERATIVO.viveu && !INTERATIVO.montando);
await p.waitForTimeout(1500);
const fRamen = p.frames().find(f => f.url() === 'about:srcdoc');
await p.evaluate(() => document.fonts.ready);

// centro de um elemento de um dos iframes, em px do palco (medido com a janela parada no lugar)
const no = (f, sel, dx = 0, dy = 0) => async () => { const b = await (await f.$(sel)).boundingBox(); return { x: b.x + b.width / 2 + dx, y: b.y + b.height / 2 + dy }; };
const fora = { x: 1980, y: 900 };
const ARTES = '.lp-menu [data-page=flashes]';
let alvo = null;   // o título que o cursor reescreve no Studio
const cur = trajeto([
  [0, fora], [S.entra + .6, fora], [S.artes - .6, { x: 1200, y: 720 }], [S.artes - .1, no(fSite, ARTES)], [S.artes + .5, no(fSite, ARTES)],
  [S.cap - .15, no(p, '#fav')], [S.cap + .3, no(p, '#fav')], [S.sai, fora],
  [E.pega - .9, fora], [E.pega - .1, async () => alvo], [E.pega + .1, async () => alvo], [E.solta + .2, async () => alvo], [E.sai - .3, fora],
  [G.ing[0] - .8, fora],
  ...['ovo', 'naruto', 'nori', 'cebolinha'].flatMap((n, i) => [[G.ing[i] - .1, no(fRamen, `[data-poe=${n}]`)], [G.ing[i] + .2, no(fRamen, `[data-poe=${n}]`)]]),
  [G.cap - .15, no(fGit, '[data-it=capturar]')], [G.cap + .5, no(fGit, '[data-it=capturar]')], [G.fecha, fora], [FIM, fora],
]);

const feitos = new Set();
const uma = async (nome, t, t0, fn) => { if (t >= t0 && !feitos.has(nome)) { feitos.add(nome); await fn(); } };
let yMenu = 0, titulo = null;
const janela = (t, a, b) => {   // cai com quique e sai voando para a esquerda
  const y = queda(linear(t, [a, a + .7]), 1100), k = entre(t, [b - .4, b]);
  return { visibility: t >= a && t < b ? 'visible' : 'hidden', transform: `translate(${-1900 * k}px, ${y}px) rotate(${-7 * k}deg)` };
};
const pulo = (t, t0, dur, alto) => { const k = linear(t, [t0, t0 + dur]); return k > 0 && k < 1 ? -alto * 4 * k * (1 - k) : 0; };
const FALAS = [[S.entra + .55, 'Abra um site e <b>mexa à vontade</b>'], [S.artes + .8, 'Gostou da tela? <b>Capturar!</b>'], [E.entra + .55, 'Cole no Studio: <b>virou tela editável</b>'],
  [E.sai - .3, ''], [G.entra + .55, 'Projeto no GitHub? <b>Use no próprio Studio</b>'], [G.cap - .6, 'Do jeitinho que você deixou: <b>Capturar!</b>'], [G.fecha, 'Pronto, <b>é só editar</b>'], [G.sai, '']];

async function quadro(t) {
  // --- o site da Morgan ---
  await uma('menu', t, S.rola[0], async () => { yMenu = await fSite.$eval('.lp-menu', e => e.getBoundingClientRect().top + scrollY - 330); });
  if (t >= S.rola[0] && t < S.artes) await fSite.evaluate(y => scrollTo(0, y), yMenu * entre(t, S.rola));
  await uma('artes', t, S.artes, async () => { await fSite.evaluate(s => document.querySelector(s).click(), ARTES); await p.waitForTimeout(600); });
  if (t >= S.desce[0] && t < S.sai) {
    const y0 = await fSite.evaluate(() => window.__y0 ??= scrollY);
    await fSite.evaluate(y => scrollTo(0, y), y0 + 330 * entre(t, S.desce));
  }
  await uma('captura', t, S.cap, async () => {
    await p.waitForTimeout(800);
    await fSite.evaluate(() => document.getAnimations().forEach(a => { try { a.finish(); } catch {} }));   // os cartões que entram ao rolar já estão no lugar
    // as imagens ficam com o endereço do site publicado, como ao capturar lá
    const json = (await fSite.evaluate(`(${capturaPagina})({baixar:false})`)).replaceAll(site.url, 'https://morgantattoo.com.br');
    const y = await fSite.evaluate(() => scrollY);
    titulo = await fEst.evaluate(([j, y]) => {
      importCapture(JSON.parse(j)); setZoom(.62); vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2; vp.scrollTop = y * .62;
      const e = scr().els.find(e => e.kind === 'text' && /flashes dispon/i.test(e.p.text)); sel = []; render();
      if (!e) return null; const r = document.querySelector(`#els .el[data-id="${e.id}"]`).getBoundingClientRect();
      return { id: e.id, texto: e.p.text, x: r.x + r.width / 2, y: r.y + r.height / 2 };
    }, [json, y]);
    if (!titulo) throw new Error('não achei o título na captura da Morgan');
    alvo = { x: 220 + titulo.x, y: 136 + titulo.y };
    await p.waitForTimeout(5000); await fEst.evaluate(() => { document.getElementById('toast').style.display = 'none'; });
  });
  // --- reescrever o título no Studio: apaga e digita ---
  if (t >= E.pega && t < E.sai) await fEst.evaluate(([o, some, vem]) => {
    const e = byId(o.id), novo = 'Virou tela, bora editar!'; e.w = Math.max(e.w, 700); e.p.nowrap = true;
    e.p.text = some < 1 ? o.texto.slice(0, Math.ceil(o.texto.length * (1 - some))) : novo.slice(0, Math.round(novo.length * vem)) || ' ';
    sel = [o.id]; render();
  }, [titulo, linear(t, [E.pega + .3, E.pega + .7]), linear(t, [E.pega + .75, E.solta + .3])]);
  // --- o projeto do GitHub ---
  for (const [i, n] of ['ovo', 'naruto', 'nori', 'cebolinha'].entries()) await uma(n, t, G.ing[i], () => fRamen.evaluate(n => document.querySelector(`[data-poe=${n}]`).click(), n));
  await uma('captura2', t, G.cap, async () => {
    await fRamen.evaluate(() => document.getAnimations().forEach(a => a.finish()));
    if (!await fGit.evaluate(async () => !!await capturarInterativo())) throw new Error('a prévia interativa não capturou');
  });
  await uma('fecha', t, G.fecha, async () => {
    await fGit.evaluate(() => { fecharInterativo(); document.getElementById('modal').classList.remove('on'); document.getElementById('toast').style.display = 'none'; setZoom(.62); vp.scrollTop = 0; vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2;
      const e = scr().els.find(e => /tigela/i.test(e.name) || (e.w === 640 && e.h === 640)); sel = e ? [e.id] : []; render(); });
  });
  for (const [n, a] of [['j1', S.entra], ['j2', E.entra], ['j3', G.entra]]) if (t >= a + .75) await uma(n, t, a, () => p.waitForTimeout(900));   // iframe que estava escondido leva um instante para pintar
  // --- animações de CSS no instante certo ---
  if (t < S.sai) await congelarDesde(fSite, t * 1000);
  if (t >= G.entra && t < G.cap) await congelarDesde(fRamen, t * 1000);

  // --- palco ---
  const naPonta = t < S.entra || t >= G.sai, tP = t >= G.sai ? t - G.sai : t;
  const fala = [...FALAS].reverse().find(([a]) => t >= a), kF = fala ? linear(t, [fala[0], fala[0] + .3]) : 0;
  const carimbada = [S.cap + .75, G.cap + .75].find(c => t >= c && t < c + .85), kC = carimbada ? linear(t, [carimbada, carimbada + .14]) : 0;
  // o Hanko: no meio nas pontas do vídeo; no canto enquanto assiste; pula até o meio para carimbar
  const vaiCarimbar = [S.cap, G.cap].find(c => t >= c + .25 && t < c + 2);
  const canto = { x: 1716, y: 800 }, meio = { x: 865, y: 420 };
  let h = naPonta ? { x: 1400, y: 690 + queda(linear(tP, [.2, .9]), 900) } : { ...canto };
  if (!naPonta && t < S.entra + .6) { const k = linear(t, [S.entra, S.entra + .6]); h = { x: 1400 + 316 * k, y: 690 + 110 * k - 160 * 4 * k * (1 - k) }; }
  if (vaiCarimbar) {
    const ida = linear(t, [vaiCarimbar + .25, vaiCarimbar + .75]), volta = linear(t, [vaiCarimbar + 1.3, vaiCarimbar + 1.85]), k = ida * (1 - volta), arco = volta > 0 ? volta : ida;
    h = { x: canto.x + (meio.x - canto.x) * k, y: canto.y + (meio.y - 238 + 40 - canto.y) * k - 200 * 4 * arco * (1 - arco) };
  }
  for (const c of [...G.ing, S.artes]) h.y += pulo(t, c + .15, .4, 46);   // comemora cada clique
  const aterrissa = [.9, S.entra + .6, S.cap + .75, S.cap + 1.85, G.cap + .75, G.cap + 1.85, G.sai + .9].map(a => onda(t, a, .22)).find(v => v != null);
  const am = aterrissa == null ? 0 : Math.sin(aterrissa * Math.PI);
  const pisca = (t * 10 | 0) % 27 === 5 ? .1 : 1;
  const feliz = carimbada || (tP > 1 && naPonta) || G.ing.some(c => t > c && t < c + .5);
  const aceno = naPonta && tP > 1 ? -100 + 25 * Math.sin(tP * 16) : 0;
  const tit = [0, 1, 2].map(i => linear(tP, [.15 + i * .38, .15 + i * .38 + .3]));
  const sumir = t < S.entra ? 1 - entre(t, [S.entra - .15, S.entra]) : 1;
  await p.evaluate(q => window.aplicar(q), {
    '#poas': { transform: `translate(${t * 2.5}px, ${t * 5}px)` },
    '#titulo': { visibility: naPonta ? 'visible' : 'hidden', opacity: sumir },
    ...Object.fromEntries(tit.map((k, i) => [`#titulo span:nth-of-type(${i + 1})`, { opacity: k, transform: `scale(${1.7 - .7 * k})` }])),
    '#fim': { visibility: t >= G.sai ? 'visible' : 'hidden', opacity: entre(t, [G.sai + 1.2, G.sai + 1.6]) },
    '#faixa': { html: fala ? fala[1] : '', opacity: kF, transform: `translateY(${(1 - kF) * -40}px)` },
    '#jSite': janela(t, S.entra, S.sai), '#jEst': janela(t, E.entra, E.sai), '#jGit': janela(t, G.entra, G.sai),
    '#fav': { classe: t > S.artes + 1 && t < S.cap + .5 ? 'on' : '' },
    '#carimbo': { visibility: carimbada ? 'visible' : 'hidden', transform: `translate(620px, 470px) rotate(-7deg) scale(${2 - kC})`, opacity: kC },
    '#clarao': { opacity: carimbada ? .75 * (1 - linear(t, [carimbada, carimbada + .3])) : 0 },
    '#hanko': { transform: `translate(${h.x}px, ${h.y}px)` },
    '#hk': { transf: `translate(${60 - 60 * (1 + .16 * am)} ${162 - 162 * (1 - .18 * am)}) scale(${1 + .16 * am} ${1 - .18 * am})` },
    '#hk-braco-d': { transf: `rotate(${aceno} 106 92)` },
    '.hk-olho': { transformBox: 'fill-box', transformOrigin: '50% 50%', transform: `scaleY(${pisca})` },
    '#hk-o': { opacity: feliz ? 1 : 0 }, '#hk-sorri': { opacity: feliz ? 0 : 1 },
  });
  const c = await cur(t);
  await cursor(p, c.x, c.y, [S.artes, S.cap, E.pega, ...G.ing, G.cap].map(a => onda(t, a, .45)).find(v => v != null) ?? null);
  if (erros.length) throw new Error('erro na página: ' + erros.join('; '));
  return p;
}

// Com --quadros, os quadros pulados ainda andam a história nos cliques (cada passo depende do anterior)
const passos = [S.rola[0], S.rola[1], S.artes, S.artes + .3, S.desce[0], S.desce[1], S.cap, E.pega, E.solta, ...G.ing, G.cap, G.fecha];
let ultimo = -1;
await renderizar({ segundos: FIM, saida: path.join(raiz, 'video/prontos/navegar.mp4'), amostras: quadros, crf: 25, largura: 1280,
  desenhar: async t => { if (quadros) { for (const x of passos.sort((a, b) => a - b)) if (x > ultimo && x < t) await quadro(x); ultimo = t; } return quadro(t); } });
await browser.close(); await srv.fechar(); await site.fechar();
