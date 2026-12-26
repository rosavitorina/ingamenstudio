// Peça 6, "Comparar": a tela editada ao lado da que veio na importação, rolando juntas.
import { abrirPalco, capturarMorganLimpa, tituloRosa, entre, INTEIRA } from './palco.mjs';

const T = { previa: 1.6, compara: 3.4, rola: [5.6, 9.6], volta: [10.6, 12.2], fim: 15.2 };
const v = await abrirPalco();
const captura = capturarMorganLimpa(v.morgan);
const f = await v.estudio();
const titulo = await f.evaluate(c => {
  project.screens = []; importCapture(c); const a = re => scr().els.find(e => e.kind === 'text' && re.test(e.p.text));
  a(/^@_morgan/).p.text = '@_seu_nome'; const s = a(/^t\s+a\s+t/); s.p.text = s.p.text.replace(/\S/g, (l => () => l.shift() || '')([...'studio']));
  setZoom(.62); vp.scrollTop = 0; vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2; sel = []; render(); return a(/^m\s+o\s+r/).id;
}, captura);
await tituloRosa(f, titulo, 1);
// as fotos ficam redondas, para a diferença aparecer também ao rolar
await f.evaluate(() => { scr().els.forEach(e => { if (e.kind === 'image' && e.y > 700) e.p.radius = 999; }); commit(); render(); });
await v.p.waitForTimeout(2500);
await v.p.evaluate(() => document.querySelector('#j-estudio .cena').insertAdjacentHTML('beforeend', '<span class="selo" id="sAgora">Agora</span><span class="selo" id="sOrig" style="background:#fffaf6;color:#741b2f">Original</span>'));
const no = s => v.no('estudio', f, s), PV = '#previa [data-pv="comparar"]';
await v.gravar({ nome: 'comparar', fim: T.fim, capa: 5.2, mostra: [[0, 'estudio']],
  falas: [[.2, 'Já mudou <b>bastante coisa?</b>'], [T.compara - .5, 'Compare com o <b>original</b>'], [T.rola[0] - .3, 'As duas <b>rolam juntas</b>'], [T.volta[1] + .3, 'O original <b>fica guardado</b>']],
  cam: [[0, INTEIRA], [T.fim, INTEIRA]],
  cursor: [[0, { x: 1000, y: 560 }], [T.previa - .1, no('[data-act="preview"]')], [T.previa + .4, no('[data-act="preview"]')], [T.compara - .1, no(PV)], [T.compara + .4, no(PV)], [T.rola[0], { x: 430, y: 520 }], [T.rola[1], { x: 430, y: 520 }], [T.volta[1], null]],
  cliques: [T.previa, T.compara],
  acoes: [
    [T.previa, async () => { await v.clicar(f, '[data-act="preview"]'); await v.p.waitForTimeout(1500); await f.evaluate(() => zoomPrevia(.9)); await v.p.waitForTimeout(300); }],
    [T.compara, async () => { await v.clicar(f, PV); await v.p.waitForTimeout(1500);
      await f.evaluate(() => { const c = document.getElementById('pvAtual'); zoomPrevia((c.clientWidth - 24) / scr().w); }); await v.p.waitForTimeout(600);
      const r = await f.evaluate(() => ['pvAtual', 'pvOriginal'].map(i => { const b = document.getElementById(i).getBoundingClientRect(); return [b.left + 24, b.top + 20]; }));
      await v.p.evaluate(r => ['sAgora', 'sOrig'].forEach((i, n) => { const e = document.getElementById(i); e.style.left = r[n][0] + 'px'; e.style.top = r[n][1] + 'px'; e.style.opacity = 1; }), r); }]],
  cada: async t => {
    if (t >= T.rola[0] && t < T.volta[1] + .1) await f.evaluate(async k => { const a = document.getElementById('pvAtual'); a.scrollTop = 1500 * k; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, entre(t, T.rola) - entre(t, T.volta));
  } });
