// Tira os prints do Studio usados no vídeo deitado (video/cenas-h/*.png), em 2x.
// Uso: node video/capturar-horizontal.mjs
// A tela editada é a própria landing do Ingamen, importada pela CLI (cli/importella.js), só a primeira dobra (1440×900).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { chromium } from 'playwright';
import { criarProjetoTextos } from '../texto/projeto.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(raiz, 'video/cenas-h');
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 });
const foto = async (nome, alvo) => {
  await page.waitForTimeout(350);
  const p = path.join(OUT, nome + '.png');
  await (alvo ? page.locator(alvo).screenshot({ path: p }) : page.screenshot({ path: p }));
  console.log('ok', nome);
};

await page.goto(pathToFileURL(path.join(raiz, 'editor-telas/index.html')).href);
await page.evaluate(() => localStorage.clear()); await page.reload();
await page.waitForSelector('body[data-pronto]'); await page.evaluate(() => document.fonts.ready);
// importa a landing com a CLI e corta na primeira dobra
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'vid-'));
const cli = spawnSync(process.execPath, [path.join(raiz, 'cli/importella.js'), raiz, '--saida', tmp, '--max', '1'], { encoding: 'utf8' });
if (cli.status) { console.error(cli.stdout, cli.stderr); process.exit(1); }
const cap = JSON.parse(fs.readFileSync(path.join(tmp, 'inicio.json'), 'utf8'));
cap.screen.name = 'Ingamen · landing'; cap.screen.h = 900;
cap.screen.els = cap.screen.els.filter(e => e.y < 900);
// a captura sobe o "Crie" (a altura de linha apertada da landing); um ajuste à mão no Studio, como a pessoa faria
for (const e of cap.screen.els) if (e.p && /^Crie$/.test(String(e.p.text || '').trim())) e.y += 70;
// a captura só leva fontes de endereço https ou data:; num servidor local as da marca ficam de fora, então vão embutidas aqui
const dataUrl = f => 'data:font/woff2;base64,' + fs.readFileSync(path.join(raiz, 'marca/fontes', f)).toString('base64');
cap.fontFaces = [['Mincho', 'mincho-500.woff2', 500], ['Mincho', 'mincho-800.woff2', 800], ['Dela', 'dela-400.woff2', 400], ['Courier Prime Logo', 'courier-prime-bold.woff2', 700]]
  .map(([fam, f, w]) => `@font-face { font-family: "${fam}"; src: url("${dataUrl(f)}") format("woff2"); font-weight: ${w}; }`);
const arqTela = path.join(tmp, 'landing.json'); fs.writeFileSync(arqTela, JSON.stringify(cap));
await page.setInputFiles('#fileOpen', arqTela); await page.waitForTimeout(1500);
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => trocarTema('verde'));   // o verde contrasta com o fundo vinho do vídeo e com o rosa da landing
await page.click('[data-act="zfit"]');
await foto('estudio');
console.log('elementos:', cap.screen.els.length);

// temas do próprio Studio
for (const t of ['rosa', 'grafite', 'bordo', 'verde']) { await page.evaluate(t => trocarTema(t), t); await foto('tema-' + t); }

// réguas, guias, camadas e o título selecionado no Inspetor
await page.check('#rulOn');
await page.evaluate(() => {
  const S = scr(); S.guides = [{ o: 'v', pos: 300 }, { o: 'h', pos: 650 }];
  const t = S.els.filter(e => /Crie|login/i.test(e.p?.text || e.name || '')).slice(0, 1);
  sel = t.map(e => e.id); commit(); render();
});
await page.click('.tabs [data-tab=layers]').catch(() => {});
await foto('recursos');
await page.click('.tabs [data-tab=comp]').catch(() => {});

// régua em centímetros, com zoom, para o decalque
await page.selectOption('#rulUnit', 'cm');
await page.evaluate(() => { const S = scr(); S.guides = []; sel = []; commit(); render(); });
await page.click('[data-act="zfit"]');
await foto('regua-cm');

// janelas: importar (três formas), por link e exportar (PNG em tamanho real + HTML)
await page.click('[data-act="open"]'); await foto('importar');
await page.click('#mbox [data-act="capture"]'); await foto('link');
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
await page.click('[data-act="export"]'); await foto('exportar');
await page.keyboard.press('Escape');

// modo Textos: os textos da própria landing
const pastaTx = fs.mkdtempSync(path.join(os.tmpdir(), 'vid-tx-'));
fs.copyFileSync(path.join(raiz, 'index.html'), path.join(pastaTx, 'index.html'));
const proj = criarProjetoTextos(pastaTx);
proj.itens[0].traducoes.en = 'Ingamen Studio';
proj.itens[1].traducoes.en = 'A screen studio that opens right in the browser, no build and no server.';
proj.itens.slice(0, 2).forEach(it => { it.revisado = true; });
const arq = path.join(pastaTx, 'textos.json');
fs.writeFileSync(arq, JSON.stringify(proj));
await page.goto(pathToFileURL(path.join(raiz, 'texto/index.html')).href);
await page.setInputFiles('#arquivo', arq); await page.waitForSelector('.linha');
await foto('textos');

await browser.close();
