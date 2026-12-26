// Peça 3, "GitHub": o repositório abre dentro do Studio funcionando; monta a tigela, captura e ela vira tela.
// A prévia e a captura são de verdade; só a resposta do GitHub é simulada, com os arquivos de video/exemplo-ramen.
import fs from 'node:fs';
import path from 'node:path';
import { raiz } from '../lib.mjs';
import { simularGithub } from '../../test/helpers/github.js';
import { abrirPalco, digitado, suave, linear, INTEIRA } from './palco.mjs';

const REPO = 'ramen/ramen-da-lua', ITENS = ['ovo', 'naruto', 'nori', 'cebolinha'];
const T = { digita: [.7, 1.9], busca: 2.4, abre: 3.7, itens: [5.8, 6.6, 7.4, 8.2], cap: 10, fecha: 11.4, arrasta: [13, 14.4], fim: 16.6 };
const arq = f => fs.readFileSync(path.join(raiz, 'video/exemplo-ramen', f), 'utf8');
const v = await abrirPalco({ preparar: p => simularGithub(p, { dono: 'ramen', nome: 'ramen-da-lua', repo: Object.fromEntries(['index.html', 'estilo.css', 'tigela.js'].map(f => [f, arq(f)])) }) });
const f = await v.estudio(); await f.evaluate(() => { GH.g = null; showGithub(); });
const no = (s, fx) => v.no('estudio', f, s, fx);
let ramen = null, ovo = null;
const ingrediente = n => async () => v.noFundo('estudio', f, ramen, `[data-poe=${n}]`)();
const noOvo = async () => { if (!ovo) throw 0; return no(`#els .el[data-id="${ovo.id}"]`)(); };
await v.gravar({ nome: 'github', fim: T.fim, capa: 9.6, mostra: [[0, 'estudio']], carimbos: [T.cap + .4],
  falas: [[.2, 'Escolha um projeto do <b>GitHub</b>'], [T.abre + .4, 'Ele abre <b>funcionando</b>'], [T.itens[3] + .8, 'Do jeito que você deixou: <b>capture</b>'], [T.fecha + .1, 'Virou <b>tela editável</b>']],
  cam: [[0, v.perto(no('#ghRepo', .3), 1.6, 120, 110)], [T.abre + .1, v.perto(no('#ghRepo', .3), 1.6, 120, 110)], [T.abre + .8, INTEIRA], [T.fecha + .4, INTEIRA], [T.arrasta[0] - .5, async () => ({ ...(await noOvo()), s: .98 })]],
  cursor: [[0, { x: 1100, y: 640 }], [.6, no('#ghRepo', .15)], [T.digita[1], no('#ghRepo', .15)], [T.busca - .1, no('[data-act=ghlist]')], [T.busca + .3, no('[data-act=ghlist]')],
    [T.abre - .1, no('[data-act=ghinterativo]')], [T.abre + .3, no('[data-act=ghinterativo]')],
    ...ITENS.flatMap((n, i) => [[T.itens[i] - .1, ingrediente(n)], [T.itens[i] + .2, ingrediente(n)]]),
    [T.cap - .1, no('[data-it=capturar]')], [T.cap + .4, no('[data-it=capturar]')], [T.fecha, null], [T.arrasta[0] - .7, null],
    [T.arrasta[0] - .1, noOvo], [T.arrasta[0], noOvo], [T.arrasta[1], async () => { const c = await noOvo(), z = await f.evaluate(() => zoom); return { x: c.x - 190 * z, y: c.y - 170 * z }; }], [T.fim, null]],
  cliques: [.6, T.busca, T.abre, ...T.itens, T.cap, T.arrasta[0] - .1],
  acoes: [
    [T.busca, async () => { await v.clicar(f, '[data-act=ghlist]'); await f.waitForSelector('#ghOut input[data-p]', { state: 'attached' }); }],
    [T.abre, async () => {
      await f.evaluate(() => abrirInterativo(GH.g, 'index.html'));
      await v.espera(f, () => INTERATIVO.viveu && !INTERATIVO.montando); await v.p.waitForTimeout(1200);
      ramen = v.p.frames().find(x => x.url() === 'about:srcdoc');
    }],
    ...ITENS.map((n, i) => [T.itens[i], () => v.clicar(ramen, `[data-poe=${n}]`)]),
    [T.cap, async () => {
      await v.p.waitForTimeout(700);
      if (!await f.evaluate(async () => !!await capturarInterativo())) throw new Error('a prévia interativa não capturou');
    }],
    [T.fecha, async () => {
      ovo = await f.evaluate(() => {
        fecharInterativo(); document.getElementById('modal').classList.remove('on'); sel = []; setZoom(.62); vp.scrollTop = 0; vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2; render();
        // o ovo é a peça pequena mais alta na pilha dentro da tigela: pega pelo que está desenhado, não pelo nome
        const t = scr().els.find(e => e.w === e.h && e.w > 400), dentro = scr().els.filter(e => e !== t && e.w < 330 && e.w > 60 && e.h > 60 && e.x > t.x + 40 && e.y > t.y + 40 && e.x + e.w < t.x + t.w - 40 && e.y + e.h < t.y + t.h - 40);
        console.log(dentro.map(e => [e.name, e.kind, e.x, e.y, e.w, e.h].join(' ')).join(' | '));
        const o = dentro[0]; const g = dentro.filter(e => e.x >= o.x - 5 && e.y >= o.y - 5 && e.x + e.w <= o.x + o.w + 5 && e.y + e.h <= o.y + o.h + 5);
        return { id: o.id, ids: g.map(e => ({ id: e.id, x: e.x, y: e.y })) };
      });
      await v.p.waitForTimeout(500);
    }]],
  cada: async t => {
    if (t < T.busca) await f.evaluate(x => { const c = document.getElementById('ghRepo'); if (c.value !== x) c.value = x; }, digitado(REPO, t, T.digita));
    if (ramen && t < T.cap) await ramen.evaluate(ms => document.getAnimations().forEach(a => { a.__t0 ??= ms; a.pause(); a.currentTime = ms - a.__t0; }), t * 1000);
    if (ovo && t >= T.arrasta[0] && t < T.arrasta[1] + .1) await f.evaluate(([ids, k]) => { ids.forEach(o => { const e = byId(o.id); e.x = o.x - 190 * k; e.y = o.y - 170 * k; }); sel = [ids[0].id]; render(); }, [ovo.ids, suave(linear(t, T.arrasta))]);
  } });
