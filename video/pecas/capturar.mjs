// Peça 2, "Capturar": navega no site, abre uma aba que só existe depois do clique, clica no favorito e a tela chega ao Studio.
// A captura é de verdade (a mesma função do favorito); só a barra do navegador é desenho.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { raiz } from '../lib.mjs';
import { abrirPalco, reescrever, entre, INTEIRA } from './palco.mjs';

const { capturaPagina } = vm.runInNewContext(fs.readFileSync(path.join(raiz, 'editor-telas/captura.js'), 'utf8') + ';({capturaPagina})');
const T = { rola: [.6, 1.5], artes: 2.5, desce: [3.2, 4.4], cap: 6, estudio: 8, perto: [9, 10.2], apaga: [11, 11.7], escreve: [12, 13.6], fim: 16.4 };
const ARTES = '.lp-menu [data-page=flashes]', NOVO = 'Virou tela, bora editar!';
const v = await abrirPalco();
const site = await v.janela('site', { url: v.site.url + '/', barra: 'morgantattoo.com.br', fav: true });
await v.espera(site, () => typeof showPage === 'function' && document.readyState === 'complete');
await site.addStyleTag({ content: '#adminAccess{display:none!important}html{scroll-behavior:auto!important}' });
const f = await v.estudio();
let yMenu = 0, yArtes = 0, alvo = null;
const noTitulo = async () => { if (!alvo) throw 0; return v.no('estudio', f, `#els .el[data-id="${alvo.id}"]`)(); };
const favorito = { x: 105, y: 84 };
await v.gravar({ nome: 'capturar', fim: T.fim, capa: 6.75, mostra: [[0, 'site'], [T.estudio, 'estudio']], carimbos: [T.cap + .4],
  falas: [[.2, 'Navegue no site <b>à vontade</b>'], [T.desce[1] + .2, 'Parou? <b>Capture</b>'], [T.estudio + .2, 'A tela chega <b>do mesmo jeito</b>'], [T.apaga[0] - .3, 'Agora é só <b>editar</b>']],
  cam: [[0, INTEIRA], [T.desce[1], INTEIRA], [T.cap - .3, { x: 500, y: 300, s: 1.25 }], [T.cap + .3, { x: 500, y: 300, s: 1.25 }], [T.cap + .9, INTEIRA], [T.perto[0], INTEIRA], [T.perto[1], async () => ({ ...(await noTitulo()), s: 1.5 })]],
  cursor: [[0, { x: 1100, y: 600 }], [T.rola[1], { x: 1100, y: 600 }], [T.artes - .1, v.no('site', site, ARTES)], [T.artes + .4, v.no('site', site, ARTES)], [T.desce[1], { x: 1000, y: 520 }],
    [T.cap - .1, favorito], [T.cap + .3, favorito], [T.estudio, null], [T.perto[1], null], [T.apaga[0] - .1, noTitulo], [T.escreve[0], noTitulo], [T.escreve[1], null]],
  cliques: [T.artes, T.cap, T.apaga[0] - .1],
  acoes: [
    [T.rola[0], async () => { yMenu = await site.$eval('.lp-menu', e => e.getBoundingClientRect().top + scrollY - 330); }],
    [T.artes, async () => { await v.clicar(site, ARTES); await v.p.waitForTimeout(700); }],
    [T.desce[0], async () => { yArtes = await site.evaluate(() => scrollY); }],
    [T.cap, async () => {
      await v.p.waitForTimeout(600);
      await site.evaluate(() => document.getAnimations().forEach(a => { try { a.finish(); } catch {} }));   // os cartões que entram ao rolar já estão no lugar
      const json = (await site.evaluate(`(${capturaPagina})({baixar:false})`)).replaceAll(v.site.url, 'https://morgantattoo.com.br');
      alvo = await f.evaluate(([j, y]) => {
        importCapture(JSON.parse(j)); setZoom(.6); vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2; vp.scrollTop = y * .6; sel = []; render();
        const e = scr().els.find(e => e.kind === 'text' && /flashes dispon/i.test(e.p.text)); e.w = Math.max(e.w, 700); return { id: e.id, texto: e.p.text };
      }, [json, await site.evaluate(() => scrollY)]);
      await v.p.waitForTimeout(2500);
    }]],
  cada: async t => {
    if (t >= T.rola[0] && t < T.artes) await site.evaluate(y => scrollTo(0, y), yMenu * entre(t, T.rola));
    if (t >= T.desce[0] && t < T.cap) await site.evaluate(y => scrollTo(0, y), yArtes + 300 * entre(t, T.desce));
    if (t >= T.apaga[0] && t < T.escreve[1] + .2) await reescrever(f, alvo.id, alvo.texto, NOVO, t, T.apaga, T.escreve);
  },
  extra: t => ({ '#j-site .fav': { classe: t > T.desce[1] && t < T.cap + .5 ? 'fav on' : 'fav' } }) });
