// Peça 5, "Textos": as frases do site numa lista; reescreve uma, aplica e ela muda na tela.
import { abrirPalco, digitado, INTEIRA } from './palco.mjs';
import { montarCha } from './cha.mjs';

const NOVO = 'Chá gelado, verão todo.';
const T = { abre: 1.4, desce: [2.4, 3.6], foco: 4.9, digita: [5.2, 7], revisa: 8.5, aplica: 9.9, volta: 10.8, fim: 15 };
const v = await abrirPalco({ preparar: p => p.addInitScript(() => {
  // no palco, a janela do modo Textos é o iframe ao lado; a conversa entre as duas é a de verdade
  if (location.pathname.startsWith('/editor-telas')) window.open = () => { parent.document.querySelector('#j-textos iframe').src = '/texto/'; return parent.frames.textos; };
  if (location.pathname.startsWith('/texto')) window.opener = parent.frames.estudio;
}) });
const f = await v.estudio(), x = await v.janela('textos', { url: 'about:blank' });
const id = (await montarCha(f, true))['Título']; await v.p.waitForTimeout(1200);
let aberto = false;
const linha = s => async () => { if (!aberto) throw 0; return v.no('textos', x, `.linha.alvo ${s}`, s === 'textarea' ? .3 : .5)(); };
const naTela = async () => v.no('estudio', f, `#els .el[data-id="${id}"]`)();
await v.gravar({ nome: 'textos', fim: T.fim, capa: 7.4, mostra: [[0, 'estudio'], [T.abre + .3, 'textos'], [T.volta, 'estudio']],
  falas: [[.2, 'Todas as frases <b>numa lista</b>'], [T.foco - .5, 'Reescreva <b>ao lado da original</b>'], [T.aplica - .6, 'Aplique com <b>um clique</b>'], [T.volta + .5, 'Pronto: <b>mudou na tela</b>']],
  cam: [[0, INTEIRA], [T.desce[1], INTEIRA], [T.foco, async () => ({ x: 710, y: (await linha('textarea')()).y, s: 1.2 })], [T.revisa - .6, async () => ({ x: 710, y: (await linha('textarea')()).y, s: 1.2 })], [T.revisa, INTEIRA], [T.volta, INTEIRA], [T.volta + .5, INTEIRA], [T.volta + 1.6, async () => ({ ...(await naTela()), s: 1.4 })]],
  cursor: [[0, { x: 1000, y: 500 }], [T.abre - .1, v.no('estudio', f, '[data-act="textos"]')], [T.abre + .3, v.no('estudio', f, '[data-act="textos"]')], [T.desce[1], { x: 1100, y: 420 }], [T.foco - .1, linha('textarea')], [T.digita[1], linha('textarea')],
    [T.revisa - .1, linha('input.rev')], [T.revisa + .3, linha('input.rev')], [T.aplica - .1, v.no('textos', x, '#aplicar')], [T.aplica + .3, v.no('textos', x, '#aplicar')], [T.volta + .6, null]],
  cliques: [T.abre, T.foco, T.revisa, T.aplica],
  acoes: [
    [T.abre, async () => {
      await v.clicar(f, '[data-act="textos"]');
      await x.waitForSelector('.linha', { state: 'attached' }); await v.p.waitForTimeout(500);
      await x.evaluate(() => [...document.querySelectorAll('.linha')].find(l => /Chá da tarde/.test(l.querySelector('.orig')?.textContent)).classList.add('alvo'));
      aberto = true;
    }],
    [T.revisa, () => v.clicar(x, '.linha.alvo input.rev')],
    [T.aplica, async () => { await v.clicar(x, '#aplicar'); await v.espera(f, n => scr().els.some(e => e.p?.text === n), NOVO); }]],
  cada: async t => {
    if (t >= T.digita[0] && t < T.revisa) await x.evaluate(n => { const c = document.querySelector('.linha.alvo textarea'); if (c.value !== n) { c.value = n; c.dispatchEvent(new Event('input', { bubbles: true })); } }, digitado(NOVO, t, T.digita));
  } });
