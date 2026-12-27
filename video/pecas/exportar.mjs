// Peça 8, "Exportar": baixa o index.html e abre a página pronta, com o botão levando à outra tela.
import { abrirPalco, INTEIRA } from './palco.mjs';
import { montarCha } from './cha.mjs';

const T = { exporta: 1.8, codigo: [3, 5.4], baixa: 6.6, abre: 7.8, clica: 10.8, fim: 15 };
const v = await abrirPalco();
const f = await v.estudio(); await montarCha(f, true); await v.p.waitForTimeout(1200);
const nav = await v.janela('nav', { url: 'about:blank', barra: 'index.html' });
const html = await f.evaluate(() => exportHTML());
await nav.setContent(html, { waitUntil: 'networkidle' }); await nav.evaluate(() => document.fonts.ready);
const no = s => v.no('estudio', f, s), BOTAO = '.screen:not([hidden]) [data-go]';
// o código fica recolhido na janela de Exportar; no vídeo ele aparece aberto
await f.evaluate(() => { const abrir = showExport; showExport = () => { abrir(); $('.codigo').open = true; }; });
await v.gravar({ nome: 'exportar', fim: T.fim, capa: 10, mostra: [[0, 'estudio'], [T.abre, 'nav']],
  falas: [[.2, 'Terminou? <b>Exporte</b>'], [T.codigo[0] - .3, 'Sai um <b>HTML limpo</b>'], [T.abre + .2, 'Abre em <b>qualquer navegador</b>'], [T.clica - .5, 'E os botões <b>já funcionam</b>']],
  cam: [[0, INTEIRA], [T.exporta + .3, INTEIRA], [T.codigo[0], v.perto(no('#code'), 1.45, -260, -120)], [T.codigo[1], v.perto(no('#code'), 1.45, -260, 60)], [T.baixa - .3, v.perto(no('[data-act="dlhtml"]'), 1.2, -200, 200)], [T.abre, v.perto(no('[data-act="dlhtml"]'), 1.2, -200, 200)], [T.abre + .01, INTEIRA]],
  cursor: [[0, { x: 1000, y: 500 }], [T.exporta - .1, no('[data-act="export"]')], [T.exporta + .3, no('[data-act="export"]')], [T.codigo[0], { x: 1300, y: 600 }], [T.codigo[1], { x: 1300, y: 600 }], [T.baixa - .1, no('[data-act="dlhtml"]')], [T.baixa + .5, no('[data-act="dlhtml"]')],
    [T.abre + .6, { x: 1000, y: 650 }], [T.clica - .7, { x: 1000, y: 650 }], [T.clica - .1, v.no('nav', nav, BOTAO)], [T.clica + .6, v.no('nav', nav, BOTAO)], [T.clica + 1.6, null]],
  cliques: [T.exporta, T.baixa, T.clica],
  acoes: [[T.exporta, () => v.clicar(f, '[data-act="export"]')], [T.abre, () => nav.evaluate(() => fit())], [T.clica + .15, () => v.clicar(nav, BOTAO)]] });
