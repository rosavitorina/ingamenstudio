// Peça 4, "Editar": arrastar com as guias, trocar a fonte e pintar com gradiente de malha.
import { abrirPalco, linear, INTEIRA } from './palco.mjs';
import { montarCha } from './cha.mjs';

const T = { pega: 1.3, solta: 3.1, titulo: 4.3, fonte: 5.7, forma: 8, tipo: 9.4, cores: [9.7, 12], fim: 15.6 };
const v = await abrirPalco();
const f = await v.estudio(), ids = await montarCha(f);
await f.evaluate(() => document.fonts.load('400 84px "Abril Fatface"')); await v.p.waitForTimeout(1200);
const el = (n, fx, fy) => v.no('estudio', f, `#els .el[data-id="${ids[n]}"]`, fx, fy), no = (s, fx) => v.no('estudio', f, s, fx);
const FONTE = '#right .fopt[data-font="Abril Fatface"]', TIPO = '#right [data-k="p.fill.type"]';
const painel = { x: 1290, y: 420, s: 1 };
let destino = null;   // calculado uma vez, antes de o botão sair do lugar
const deslizar = async () => { if (!destino) { const c = await el('Botão')(), z = await f.evaluate(() => zoom); destino = { x: c.x - 170 * z, y: c.y - 60 * z }; } return destino; };
await v.gravar({ nome: 'editar', fim: T.fim, capa: 14.4, mostra: [[0, 'estudio']],
  falas: [[.2, 'Arraste: as guias <b>alinham</b>'], [T.titulo - .6, 'Escolha a <b>fonte</b>'], [T.forma - .5, 'Pinte com <b>gradiente de malha</b>'], [T.cores[1] + .8, 'Tudo <b>sem código</b>']],
  cam: [[0, v.perto(el('Texto'), 1.35, 60)], [T.solta + .2, v.perto(el('Texto'), 1.35, 60)], [T.titulo, painel], [T.cores[1] + .4, painel], [T.cores[1] + 1.2, INTEIRA]],
  cursor: [[0, { x: 900, y: 640 }], [T.pega - .1, el('Botão')], [T.pega, el('Botão')], [T.solta, deslizar], [T.solta + .3, deslizar], [T.titulo - .1, el('Título', .6, .3)], [T.titulo + .4, el('Título', .6, .3)],
    [T.fonte - .1, no(FONTE, .4)], [T.fonte + .8, no(FONTE, .4)], [T.forma - .1, el('Forma', .5, .85)], [T.forma + .4, el('Forma', .5, .85)], [T.tipo - .1, no(TIPO)], [T.tipo + .3, no(TIPO)],
    [T.cores[1], no(TIPO, 1.2)], [T.cores[1] + .8, null]],
  arrastos: [[T.pega, T.solta + .25]],
  cliques: [T.pega - .1, T.titulo, T.fonte, T.forma, T.tipo],
  acoes: [
    [T.pega - .1, () => f.evaluate(id => { sel = [id]; render(); }, ids['Botão'])],
    [T.titulo, () => f.evaluate(([id, s]) => { sel = [id]; render(); const o = document.querySelector(s); o.closest('.flist').scrollTop = o.offsetTop - 70; o.closest('.fontpick').scrollIntoView({ block: 'center' }); }, [ids['Título'], FONTE])],
    [T.fonte, () => v.clicar(f, FONTE)],
    [T.forma, () => f.evaluate(([id, s]) => { sel = [id]; render(); document.querySelector(s).scrollIntoView({ block: 'start' }); document.querySelector('#right').scrollTop -= 230; }, [ids['Forma'], TIPO])],
    [T.tipo + .1, async () => { await f.selectOption(TIPO, 'mesh', { force: true }); await f.evaluate(s => { document.querySelector(s).scrollIntoView({ block: 'start' }); document.querySelector('#right').scrollTop -= 230; }, TIPO); }],
    [T.cores[1] + .6, () => f.evaluate(() => { sel = []; render(); })]],
  cada: async t => {
    if (t >= T.cores[0] && t < T.cores[1] + .1) await f.evaluate(([id, ks]) => {
      const mix = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
      const p = byId(id).p.fill, alvo = { c1: '#ff8fb3', c2: '#ffd27a', c3: '#d8343f', c4: '#ffe3ef' };
      Object.entries(alvo).forEach(([c, v], i) => { p[c] = mix('#d9cfc8', v, ks[i]); const inp = document.querySelector(`#right [data-k="p.fill.${c}"]`); if (inp) inp.value = p[c]; });
      renderStage();
    }, [ids['Forma'], [0, .45, .9, 1.35].map(d => linear(t, [T.cores[0] + d, T.cores[0] + d + .8]))]);
  } });
