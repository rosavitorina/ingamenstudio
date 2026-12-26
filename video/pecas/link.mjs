// Peça 1, "Link": cola o endereço, a página vira tela, e o texto e a cor já mudam.
import { abrirPalco, capturarMorganLimpa, digitado, reescrever, tituloRosa, entre, INTEIRA } from './palco.mjs';

const LINK = 'morgantattoo.com.br';
const T = { digita: [1.2, 2.7], clica: 3.4, perto: [5, 6.4], apaga: [7.6, 8.4], escreve: [8.7, 9.9], cor: [11.6, 13], fim: 15.6 };
let captura;
const v = await abrirPalco({ preparar: p => p.route('**/api/importar', r =>   // sem gastar o limite do dia nem depender da internet
  r.fulfill({ json: r.request().method() === 'POST' ? { captura, restantes: 9 } : { restantes: 9 } })) });
captura = capturarMorganLimpa(v.morgan);
const f = await v.estudio(); await f.evaluate(() => showCapture());
const campo = v.no('estudio', f, '#linkUrl', .15), botao = v.no('estudio', f, '#linkBtn');
let ids = null;
const el = (qual, fx) => async () => { if (!ids) throw 0; return v.no('estudio', f, `#els .el[data-id="${ids[qual]}"]`, fx)(); };
await v.gravar({ nome: 'link', fim: T.fim, capa: 14, mostra: [[0, 'estudio']],
  falas: [[.2, 'Cole o <b>link</b> de um site'], [T.clica + .5, 'Ele vira uma <b>tela editável</b>'], [T.apaga[0] - .4, 'Troque o <b>texto</b>'], [T.cor[0] - .9, 'Mude a <b>cor</b>']],
  cam: [[0, v.perto(campo, 1.7, 200, 60)], [T.clica + .1, v.perto(campo, 1.7, 200, 60)], [T.clica + .9, INTEIRA], [T.perto[0], INTEIRA], [T.perto[1], async () => ({ ...(await el('arroba')()), s: 1.55 })]],
  cursor: [[0, { x: 1100, y: 650 }], [1.1, campo], [T.digita[1], campo], [T.clica - .1, botao], [T.clica + .3, botao], [T.perto[0], null], [T.perto[1], null],
    [T.apaga[0] - .2, el('arroba')], [T.escreve[1], el('arroba')], [T.cor[0] - .3, el('titulo', .42)], [T.cor[1], el('titulo', .42)], [T.cor[1] + .8, null]],
  cliques: [1.1, T.clica, T.apaga[0] - .1, T.cor[0] - .2],
  acoes: [[T.clica + .15, async () => {
    await v.clicar(f, '#linkBtn');
    await v.espera(f, () => scr().els.length > 100);
    ids = await f.evaluate(() => { setZoom(.62); vp.scrollTop = 0; vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2; sel = []; render();
      const a = re => scr().els.find(e => e.kind === 'text' && re.test(e.p.text)); return { arroba: a(/^@_morgan/).id, texto: a(/^@_morgan/).p.text, titulo: a(/^m\s+o\s+r/).id }; });
    await v.p.waitForTimeout(1500);
  }], [T.cor[0] - .2, () => f.evaluate(id => { sel = [id]; render(); }, ids.titulo)], [T.cor[1] + .4, () => f.evaluate(() => { sel = []; render(); })]],
  cada: async t => {
    if (t < T.clica) await f.evaluate(x => { const c = document.getElementById('linkUrl'); if (c.value !== x) c.value = x; }, digitado(LINK, t, T.digita));
    if (t >= T.apaga[0] && t < T.escreve[1] + .2) await reescrever(f, ids.arroba, ids.texto, '@_seu_nome', t, T.apaga, T.escreve);
    if (t >= T.cor[0] && t < T.cor[1] + .1) await tituloRosa(f, ids.titulo, entre(t, T.cor));
  } });
