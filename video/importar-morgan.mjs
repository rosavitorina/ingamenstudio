// Vídeo "importe e monte": o Studio (tema preto) importa o site da Morgan Tattoo "por link", dá zoom no topo
// e o monta peça por peça; depois o site no ar e o fecho na landing, com as peças de mahjong caindo e abrindo.
// Uso:  node video/importar-morgan.mjs [--morgan ../morgan_site] [--quadros 0,150,600]
// A captura vem do repositório local da Morgan pela CLI; a resposta do "Por link" é simulada com ela,
// para o vídeo não gastar o limite diário nem depender da internet.
import { chromium } from 'playwright';
import path from 'node:path';
import { subirServidor } from '../test/helpers/servidor.js';
import { raiz, args, capturarMorgan, abrirEstudio, novaPagina, cenaMontagem, camada, legenda, cursor, onda, centro,
  congelar, congelarDesde, entre, linear, mistura, queda, renderizar } from './lib.mjs';

const SITE = 'https://morgantattoo.com.br/';
// Linha do tempo (segundos)
const T = { modal: 1.2, digita: [1.8, 3.6], clica: 4.1, zoom: [5.6, 7.4], some: [7.6, 8.2], monta: [8.6, 20.5], fim: 22 };
const F = { site: 22, landing: 28.5, logo: [29.4, 30.1], rola: [30.3, 31.4], cai: 31.3, studio: 33.4, precisao: 34.7, fim: 37 };

const { morgan, quadros } = args();
const captura = capturarMorgan(morgan, SITE);
const srv = await subirServidor(raiz);
const browser = await chromium.launch();

const studio = await abrirEstudio(browser, srv.url, captura);
const montar = await cenaMontagem(studio, T);

const site = await novaPagina(browser, { tema: null });
await site.goto(SITE, { waitUntil: 'networkidle' });
await camada(site, { cursor: false });

// Fecho: a landing. Começa no topo (o logo pulsa), rola até a mesa, as peças caem uma a uma
// e o cursor abre a gaveta do Studio e depois a da Precisão.
const fecho = await novaPagina(browser, { tema: null });
await fecho.goto(srv.url + '/', { waitUntil: 'networkidle' });
await camada(fecho);
const yMesa = await fecho.$eval('.mesa-faixa', e => { const r = e.getBoundingClientRect(); return r.bottom + scrollY - innerHeight; });   // a faixa da mesa encostada no pé da tela
let alvoStudio, alvoPrecisao, clicados = 0;
async function landing(t) {
  await fecho.evaluate(([y, kLogo, quedas]) => {
    scrollTo(0, y);
    const logo = document.querySelector('.cabeca .logo');
    logo.style.transform = `scale(${1 + .08 * Math.sin(kLogo * Math.PI)})`; logo.style.transformOrigin = 'left center';
    document.querySelectorAll('.mesa > li').forEach((li, i) => { li.style.transform = `translateY(${quedas[i]}px)`; li.style.opacity = quedas[i] <= -239 ? 0 : 1; });
  }, [yMesa * entre(t, F.rola), entre(t, F.logo), [0, 1, 2, 3].map(i => queda(linear(t, [F.cai + i * .28, F.cai + i * .28 + .75]), 240))]);
  if (!alvoStudio && t >= F.rola[1]) {
    // mede no lugar final (sem a queda aplicada no li)
    [alvoStudio, alvoPrecisao] = await fecho.evaluate(() => ['estudio', 'reguas'].map(n => {
      const b = document.querySelector(`[aria-controls="painel-${n}"]`), li = b.parentElement, antes = li.style.transform;
      li.style.transform = ''; const r = b.getBoundingClientRect(); li.style.transform = antes;
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }));
  }
  // as gavetas abrem pelo clique de verdade (a animação de entrada da landing roda quadro a quadro)
  if (clicados === 0 && t >= F.studio) { await fecho.click('[aria-controls="painel-estudio"]', { force: true }); clicados = 1; }
  if (clicados === 1 && t >= F.precisao) { await fecho.click('[aria-controls="painel-reguas"]', { force: true }); clicados = 2; }
  const fora = { x: 1500, y: 1100 };
  const c = !alvoStudio ? { x: -80, y: -80 }
    : t < F.studio ? mistura(fora, alvoStudio, entre(t, [F.studio - .9, F.studio - .1]))
    : t < F.precisao ? mistura(alvoStudio, alvoPrecisao, entre(t, [F.precisao - .8, F.precisao - .1]))
    : alvoPrecisao;
  await cursor(fecho, c.x, c.y, onda(t, F.studio - .1, .55) ?? onda(t, F.precisao - .1, .55));
  const segunda = t >= F.rola[0];
  await legenda(fecho, segunda ? 'ingamenstudio.com.br' : 'Importe e edite qualquer site da internet',
    segunda ? entre(t, [F.rola[1], F.rola[1] + .4]) : entre(t, [F.landing + .3, F.landing + .7]));
  await congelarDesde(fecho, (t - F.landing) * 1000);
  return fecho;
}

await renderizar({
  segundos: F.fim, saida: path.join(raiz, 'video/prontos/importar-morgan.mp4'), amostras: quadros,
  desenhar: async t => {
    if (t < F.site) return montar(t);
    if (t < F.landing) {
      await legenda(site, 'No ar: morgantattoo.com.br, feito no Ingamen Studio', entre(t, [F.site + .2, F.site + .6]));
      await congelar(site, (t - F.site) * 1000); return site;
    }
    return landing(t);
  },
});
await browser.close(); await srv.fechar();
