// Peça 7, "Imprimir": a régua em cm, o PNG a 300 dpi e o papel do tamanho certo sobre a base de corte.
// O desenho no papel é o PNG que o Studio gerou; a base tem 1 cm a cada 42 px.
import { abrirPalco, entre, linear, suave } from './palco.mjs';

const T = { cm: 1.7, exporta: 5, png: 6.9, mesa: 8.6, regua: [10, 11], fim: 15.6 }, CM = 42;
const PET = 'M0 0C-46-34-58-96-26-132Q-12-150 0-126 12-150 26-132C58-96 46-34 0 0Z';
const flor = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${[0, 72, 144, 216, 288].map(a => `<g transform="rotate(${a})"><path d="${PET}"/><path d="M0-22V-88M-9-26Q-20-54-20-78M9-26Q20-54 20-78" stroke-width="2.2"/></g>`).join('')}<circle r="13" fill="#fff"/>${[...Array(10)].map((_, i) => `<g transform="rotate(${i * 36 + 18})"><path d="M0-13V-42" stroke-width="2.2"/><circle cy="-46" r="4" fill="#111"/></g>`).join('')}</g>`;
const folha = (x, y, a, k = 1) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><path d="M0 0C34-26 40-76 0-118C-40-76-34-26 0 0Z"/><path d="M0 0V-104M0-30L18-46M0-30L-18-46M0-58L16-74M0-58L-16-74" stroke-width="2.2"/></g>`;
const SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 378 567" fill="none" stroke="#111" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"><path d="M176 300C168 380 214 430 186 540M184 400C230 380 268 356 288 318"/>${folha(192, 452, 62)}${folha(190, 486, -58, .9)}${flor(178, 180, 1.12)}${flor(290, 300, .5)}</svg>`;
const v = await abrirPalco();
const f = await v.estudio();
await f.evaluate(svg => {
  const S = newScreen('flor', 378, 567); project.screens = [S]; go(S.id);
  const e = createEl('icon:check').el; Object.assign(e, { name: 'Flor', kind: 'svg', x: 0, y: 0, w: 378, h: 567 }); e.p = mergeP({ svg: cleanSVG(svg), color: '#111111' }); S.els.push(e);
  sel = []; commit(); setZoom(1.2); render(); vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2; vp.scrollTop = 0;
}, SVG);
await v.p.waitForTimeout(800);
const png = await f.evaluate(async () => { const r = await telaParaPng(cur); if (r.erro) throw new Error(r.erro); return new Promise(ok => { const l = new FileReader(); l.onload = () => ok(l.result); l.readAsDataURL(r.blob); }); });
const reguaSvg = (cm, deitada) => { const L = cm * CM + 40, m = [...Array(cm * 10 + 1)].map((_, i) => { const p = 20 + i * CM / 10, h = i % 10 ? i % 5 ? 12 : 20 : 30; return deitada ? `<path d="M${p} 0V${h}"/>` : `<path d="M70 ${p}H${70 - h}"/>`; }).join('');
  const n = [...Array(cm + 1)].map((_, i) => deitada ? `<text x="${20 + i * CM}" y="54">${i}</text>` : `<text x="22" y="${28 + i * CM}">${i}</text>`).join('');
  return `<svg width="${deitada ? L : 70}" height="${deitada ? 70 : L}" stroke="#2a0a12" stroke-width="1.6" style="position:absolute;inset:0"><rect width="100%" height="100%" rx="8" fill="#ffd98a" stroke="none"/>${m}<g stroke="none" fill="#2a0a12" font="700 20px system-ui" style="font:700 20px system-ui;text-anchor:middle">${n}</g></svg>`; };
const PX = 627, PY = 100;   // canto do papel, numa linha da base
await v.janela('mesa', { html: `<div style="position:absolute;inset:0;background:#1f5148;background-image:linear-gradient(#ffffff2e 2px,transparent 2px),linear-gradient(90deg,#ffffff2e 2px,transparent 2px);background-size:${CM}px ${CM}px;background-position:${PX % CM - 1}px ${PY % CM - 1}px"></div>
  <div id="papel" style="position:absolute;left:${PX}px;top:${PY}px;width:${10 * CM}px;height:${15 * CM}px;background:#fff;box-shadow:0 14px 26px #0007"><img src="${png}" style="width:100%;height:100%;display:block"></div>
  <div id="rL" style="position:absolute;left:${PX - 78}px;top:${PY - 20}px;width:70px;height:${15 * CM + 40}px;filter:drop-shadow(0 8px 10px #0006)">${reguaSvg(15)}</div>
  <div id="rT" style="position:absolute;left:${PX - 20}px;top:${PY - 78}px;width:${10 * CM + 40}px;height:70px;filter:drop-shadow(0 8px 10px #0006)">${reguaSvg(10, true)}</div>
  <div id="med" style="position:absolute;left:1130px;top:330px;font:400 76px/1.1 Dela,sans-serif;color:#fffaf6">10 × 15 cm</div>
  <div id="dpi" style="position:absolute;left:1134px;top:424px;font:800 42px/1.2 Mincho,serif;color:#f7c6d3">300 dpi</div>` });
const no = s => v.no('estudio', f, s);
const MESA = { x: 837, y: 400, s: .8 };
await v.gravar({ nome: 'imprimir', fim: T.fim, capa: 13, mostra: [[0, 'estudio'], [T.mesa, 'mesa']],
  falas: [[.2, 'A régua mede em <b>centímetros</b>'], [T.exporta - .5, 'Baixe o PNG em <b>300 dpi</b>'], [T.mesa + .3, 'No papel: <b>do mesmo tamanho</b>']],
  cam: [[0, { x: 837, y: 500, s: 1 }], [1, { x: 837, y: 500, s: 1 }], [T.cm + .4, { x: 837, y: 700, s: 1.2 }], [T.cm + .9, { x: 837, y: 700, s: 1.2 }], [T.cm + 2.1, { x: 700, y: 180, s: 1.5 }], [T.exporta - .6, { x: 700, y: 180, s: 1.5 }], [T.exporta, { x: 1400, y: 200, s: 1.2 }], [T.exporta + .6, { x: 837, y: 260, s: 1.05 }], [T.mesa, { x: 837, y: 260, s: 1.05 }], [T.mesa + .01, MESA], [T.fim, MESA]],
  cursor: [[0, { x: 1000, y: 600 }], [T.cm - .1, no('#rulUnit')], [T.cm + .5, no('#rulUnit')], [T.exporta - .8, { x: 1100, y: 330 }], [T.exporta - .1, no('[data-act="export"]')], [T.exporta + .3, no('[data-act="export"]')], [T.png - .1, no('[data-act="dlpng"]')], [T.png + .5, no('[data-act="dlpng"]')], [T.mesa, null]],
  cliques: [T.cm, T.exporta, T.png],
  acoes: [[T.cm, async () => { await f.evaluate(() => { const r = document.getElementById('rulOn'); if (!r.checked) r.click(); }); await f.selectOption('#rulUnit', 'cm', { force: true }); }],
    [T.exporta, () => v.clicar(f, '[data-act="export"]')]],
  extra: t => { const k = suave(linear(t, [T.mesa + .35, T.mesa + 1])), r = entre(t, T.regua), m = entre(t, [T.regua[1], T.regua[1] + .4]); return {
    '#papel': { transform: `translateY(${(1 - k) * -760}px) rotate(${(1 - k) * -9}deg)` }, '#rL': { transform: `translateX(${(1 - r) * -1000}px)` }, '#rT': { transform: `translateY(${(1 - r) * -260}px)` },
    '#med': { opacity: m, transform: `translateX(${(1 - m) * 60}px)` }, '#dpi': { opacity: entre(t, [T.regua[1] + .4, T.regua[1] + .8]) } }; } });
