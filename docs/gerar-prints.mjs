// Gera os prints do README e da página de comparação: node docs/gerar-prints.mjs
// (os das peças da landing saem junto com os vídeos: video/README.md)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { criarProjetoTextos } from '../texto/projeto.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const saida = path.join(raiz, 'docs/prints');
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });

await page.goto(pathToFileURL(path.join(raiz, 'editor-telas/index.html')).href);
await page.evaluate(() => localStorage.clear()); await page.reload();
await page.evaluate(() => { project.screens.push(tplLanding()); go(project.screens.at(-1).id); });
await page.click('[data-act="zfit"]'); await page.waitForTimeout(500);
await page.screenshot({ path: path.join(saida, 'estudio.png') });

// a tela que aparece atrás da janela Importar: réguas + guias, grupo selecionado e malha
await page.check('#rulOn');
await page.evaluate(() => {
  const S = scr(); S.guides = [{ o: 'v', pos: 90 }, { o: 'h', pos: 340 }];
  const blob = S.els.find(e => e.name.startsWith('Blob'));
  Object.assign(blob.p.fill, { type: 'mesh', c1: '#5c0f2e', c2: '#ff4f9a', c3: '#0e0b0c', c4: '#ffe3ef' });
  const [a, b] = S.els.filter(e => e.kind === 'text').slice(0, 2); sel = [a.id, b.id]; groupSel();
  sel = [blob.id]; blob.p.anim = { type: 'float', dur: 3, delay: 0, loop: true };
  commit(); render();
});
await page.waitForTimeout(300);

// segundo print: a janela Importar
await page.click('[data-act="open"]'); await page.waitForTimeout(400);
await page.screenshot({ path: path.join(saida, 'importar.png') });

const proj = criarProjetoTextos(path.join(raiz, 'test/fixtures/portfolio'));
proj.itens.slice(0, 3).forEach((it, i) => { it.traducoes.en = ['Hi, I am Ana', 'Designer and developer', 'See my work'][i]; it.revisado = i === 0; });
const arq = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'pr-')), 'textos.json');
fs.writeFileSync(arq, JSON.stringify(proj));
await page.goto(pathToFileURL(path.join(raiz, 'texto/index.html')).href);
await page.setInputFiles('#arquivo', arq); await page.waitForSelector('.linha');
await page.screenshot({ path: path.join(saida, 'textos.png') });
await browser.close();
