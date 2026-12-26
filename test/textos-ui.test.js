import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
import { criarProjetoTextos } from '../texto/projeto.js';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const pagina = pathToFileURL(path.resolve(aqui, '../texto/index.html')).href;

test('tela de Textos: progresso, prévia, idiomas, revisado, filtro, salvar e retomar', async () => {
  const proj = criarProjetoTextos(path.join(aqui, 'fixtures/portfolio'));
  proj.avisos.push('Aviso de teste');
  const arq = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ui-')), 'textos.json');
  fs.writeFileSync(arq, JSON.stringify(proj));
  const total = proj.itens.length;

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(); const erros = [];
    page.on('pageerror', e => erros.push(e.message)); page.on('console', m => m.type() === 'error' && erros.push(m.text()));
    await page.goto(pagina);
    await page.setInputFiles('#arquivo', arq);
    await page.waitForSelector('.linha');

    assert.equal(await page.textContent('#progresso'), `0 de ${total} reescritos (Português)`);
    assert.match(await page.textContent('.avisos'), /Aviso de teste/);
    const h1 = page.locator('.linha', { hasText: 'Olá, eu sou a Ana' });
    assert.match(await h1.locator('.orig').textContent(), /Olá, eu sou a Ana/);

    await h1.locator('textarea[data-lang="pt"]').fill('Oi, sou a Ana');
    assert.equal(await page.textContent('#progresso'), `1 de ${total} reescritos (Português)`);
    assert.equal((await h1.locator('.previa').textContent()).trim(), 'Oi, sou a Ana');

    await h1.locator('input.rev').check();
    assert.equal(await page.textContent('#revisados'), '1 revisado');

    await page.click('button[data-lang="en"]');
    assert.equal(await page.textContent('#progresso'), `0 de ${total} reescritos (Inglês)`);
    await page.locator('.linha', { hasText: 'Ver trabalhos' }).locator('textarea[data-lang="en"]').fill('See work');
    assert.equal(await page.textContent('#progresso'), `1 de ${total} reescritos (Inglês)`);

    await page.selectOption('#filtro', 'pendentes');
    assert.equal(await page.locator('.linha').count(), total - 1);
    await page.selectOption('#filtro', 'ordem');
    await page.fill('#busca', 'trabalhos');
    assert.equal(await page.locator('.linha').count(), 1);
    await page.fill('#busca', '');

    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#salvar')]);
    const salvo = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
    assert.equal(salvo.itens.find(i => i.original === 'Olá, eu sou a Ana').traducoes.pt, 'Oi, sou a Ana');
    assert.equal(salvo.itens.find(i => i.original === 'Olá, eu sou a Ana').revisado, true);

    await page.reload();   // retoma de onde parou (salvo no navegador)
    assert.equal(await page.locator('.linha').count(), total);
    assert.equal(await page.locator('.linha', { hasText: 'Olá, eu sou a Ana' }).locator('textarea[data-lang="pt"]').inputValue(), 'Oi, sou a Ana');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('tela de Textos: avulsos no fim e Filtrar por', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-'));
  const salvar = (nome, proj) => { const a = path.join(dir, nome); fs.writeFileSync(a, JSON.stringify(proj)); return a; };
  const proj = criarProjetoTextos(path.join(aqui, 'fixtures/portfolio'));
  const copia = (original, extra = {}) => ({ ...structuredClone(proj.itens[0]), id: 'x-' + original, original, ...extra });
  proj.itens.unshift(copia('_'), copia('1'), copia('é'), copia('日本'));
  const soAvulsos = { ...proj, avisos: [], itens: [copia('1'), copia('2')] };
  const misto = { ...proj, avisos: [], itens: [copia('Uma frase de verdade'), copia('<b>1</b>', { misto: true })] };

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(); const erros = [];
    page.on('pageerror', e => erros.push(e.message));
    await page.goto(pagina);
    await page.evaluate(() => localStorage.clear());
    await page.setInputFiles('#arquivo', salvar('a.json', proj));
    await page.waitForSelector('.linha');
    const ordem = () => page.$$eval('.linha .orig', os => os.map(o => o.textContent));

    assert.equal(await page.inputValue('#filtro'), 'ordem');
    let o = await ordem();
    assert.deepEqual(o.slice(-3).sort(), ['1', '_', 'é'].sort());           // avulsos por último ('é' tem 1 caractere)
    assert.ok(o.indexOf('日本') < o.length - 3);                             // 2 letras: não é avulso
    assert.match(await page.textContent('h2.avulsos'), /Avulsos: números e símbolos/);
    await page.selectOption('#filtro', 'maiores'); o = await ordem();
    assert.ok(o[0].length >= o[1].length && o.at(-1).length <= o[1].length);
    assert.equal(await page.locator('h2.arquivo:not(.avulsos), h3.secao').count(), 0);
    assert.equal(await page.locator('.linha .origem').count(), await page.locator('.linha').count());
    await page.selectOption('#filtro', 'menores'); o = (await ordem()).slice(0, -3); assert.ok(o[0].length <= o.at(-1).length);   // os 3 avulsos ficam no fim
    await page.selectOption('#filtro', 'avulsos'); assert.deepEqual((await ordem()).sort(), ['1', '_', 'é'].sort());
    await page.selectOption('#filtro', 'maiores'); await page.fill('#busca', 'trabalhos');
    assert.equal(await page.locator('.linha').count(), 1);                   // busca + ordem juntas
    await page.fill('#busca', '');

    await page.setInputFiles('#arquivo', salvar('b.json', soAvulsos));      // só avulsos: a lista não fica vazia
    await page.selectOption('#filtro', 'ordem');
    await page.waitForSelector('h2.avulsos');
    assert.equal(await page.locator('.linha').count(), 2);
    assert.doesNotMatch(await page.textContent('#conteudo'), /Nenhum texto/);

    await page.setInputFiles('#arquivo', salvar('c.json', misto));          // tags não contam: '<b>1</b>' é avulso
    await page.waitForSelector('.linha .orig:has-text("Uma frase")');
    assert.deepEqual(await ordem(), ['Uma frase de verdade', '<b>1</b>']);
    assert.equal(await page.locator('h2.avulsos ~ .linha').count(), 1);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('tela de Textos: ajustes finos de avulsos, etiquetas, foco e desempenho', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ui-'));
  const proj = criarProjetoTextos(path.join(aqui, 'fixtures/portfolio'));
  const copia = (original, extra = {}) => ({ ...structuredClone(proj.itens[0]), id: 'x-' + original, original, misto: false, ...extra });
  proj.itens.unshift(copia('_'), copia('é'), copia('<x>'), copia('Uma frase bem comprida para medir'));
  const arq = path.join(dir, 'a.json'); fs.writeFileSync(arq, JSON.stringify(proj));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(pagina);
    await page.evaluate(() => localStorage.clear());
    await page.setInputFiles('#arquivo', arq);
    await page.waitForSelector('.linha');
    const ordem = () => page.$$eval('.linha .orig', os => os.map(o => o.textContent));
    const avulsos = () => page.$$eval('h2.avulsos ~ .linha .orig', os => os.map(o => o.textContent).sort());

    assert.deepEqual(await avulsos(), ['_', 'é'].sort(), '"é" decomposto é um caractere só; "<x>" sem marcação de misto é texto');
    assert.equal(await page.textContent('.cab span:first-child'), 'Tipo · origem');

    for (const f of ['maiores', 'menores']) {                              // nas ordens por tamanho, avulsos continuam no fim
      await page.selectOption('#filtro', f);
      const o = await ordem(), resto = o.slice(0, -2).map(t => t.length);
      assert.deepEqual(o.slice(-2).sort(), ['_', 'é'].sort(), f);
      assert.deepEqual(resto, [...resto].sort((a, b) => f === 'maiores' ? b - a : a - b), f);
      assert.equal(await page.locator('h2.avulsos').count(), 1, f);
    }

    const quebra = await page.$eval('.linha .origem', el => [getComputedStyle(el).wordBreak, getComputedStyle(el).overflowWrap]);
    assert.deepEqual(quebra, ['normal', 'anywhere'], 'a etiqueta quebra nos espaços, não no meio da palavra');

    await page.focus('#filtro');
    const anel = sel => page.$eval(sel, el => { el.focus(); const c = getComputedStyle(el); return [c.outlineStyle, c.outlineWidth, c.outlineColor]; });
    assert.deepEqual(await anel('#filtro'), await anel('#busca'), 'o menu mostra o mesmo anel de foco da busca');

    const total = await page.evaluate(() => {                              // uma tecla na busca não relê o HTML de cada texto
      window.__parses = 0; const orig = DOMParser.prototype.parseFromString;
      DOMParser.prototype.parseFromString = function (...a) { window.__parses++; return orig.apply(this, a); };
      return document.querySelectorAll('.linha').length;
    });
    await page.fill('#busca', 'a');
    assert.ok(await page.evaluate(() => window.__parses) < total, 'parse de HTML por item a cada tecla');
  } finally { await browser.close(); }
});

test('tela de Textos: arquivo que não é textos.json mostra mensagem, sem quebrar', async () => {
  const arq = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ui-')), 'x.json');
  fs.writeFileSync(arq, '{"a":1}');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(pagina);
    await page.evaluate(() => localStorage.clear());
    await page.setInputFiles('#arquivo', arq);
    await page.waitForSelector('.vazio:has-text("não parece")');
    assert.match(await page.textContent('#conteudo'), /não parece um textos\.json/);
  } finally { await browser.close(); }
});
