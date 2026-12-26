// Tira os prints do estúdio usados no vídeo (video/cenas/*.png), em 2x.
import { chromium } from 'playwright';
import { URL_ESTUDIO } from '../test/helpers/estudio.js';
import { fileURLToPath } from 'node:url';
const OUT = fileURLToPath(new URL('./cenas/', import.meta.url));
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await page.goto(URL_ESTUDIO); await page.evaluate(() => localStorage.clear()); await page.reload();
await page.waitForSelector('body[data-pronto]'); await page.evaluate(() => document.fonts.ready);
const foto = async (nome, alvo) => { await page.waitForTimeout(250); await (alvo ? page.locator(alvo).screenshot({ path: OUT + nome + '.png' }) : page.screenshot({ path: OUT + nome + '.png' })); };
console.log(await page.evaluate(() => scr().els.map(e => `${e.kind}:${e.name}`).join(' | ')));
// título selecionado
await page.evaluate(() => { const t = scr().els.find(e => e.kind === 'text'); sel = [t.id]; render(); });
await foto('estudio-rosa');
for (const t of ['grafite', 'verde', 'bordo']) { await page.evaluate(t => trocarTema(t), t); await foto('estudio-' + t); }
await page.evaluate(() => trocarTema('rosa'));
// fontes no Inspetor
await page.evaluate(() => document.querySelector('#right .fontpick').scrollIntoView({ block: 'start' }));
await foto('fontes', '#right');
// gradiente: seleciona a forma decorativa
await page.evaluate(() => { const b = scr().els.find(e => e.kind === 'shape'); sel = [b.id]; render(); });
await page.waitForTimeout(200);
await page.evaluate(() => { const d = [...document.querySelectorAll('#right details')].find(d => /preench|fundo|cor/i.test(d.querySelector('summary').textContent)); d.open = true; d.scrollIntoView({ block: 'start' }); });
await foto('gradiente', '#right');
await foto('estudio-forma');
// ícones
await page.click('.tabs [data-tab=icon]'); await foto('icones', '#left');
await page.click('.tabs [data-tab=comp]');
// importar e exportar
await page.click('#top [data-act=open]'); await foto('importar', '#mbox'); await foto('importar-tela');
await page.keyboard.press('Escape');
await page.click('#top [data-act=export]'); await foto('exportar', '#mbox');
await page.keyboard.press('Escape');
console.log(JSON.stringify(await page.evaluate(() => ({ icones: Object.keys(ICONS).length, fontes: Object.keys(FONTS).length + Object.keys(SISTEMA_FONTES).length }))));
await browser.close();
