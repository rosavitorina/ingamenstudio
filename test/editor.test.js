import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, '..');

test('editor importa vários arquivos de captura de uma vez, sem erro de console', async () => {
  const saida = fs.mkdtempSync(path.join(os.tmpdir(), 'ed-'));
  execFileSync('node', [path.join(raiz, 'cli/importella.js'), path.join(aqui, 'fixtures/site'), '--saida', saida]);
  const arquivos = fs.readdirSync(saida).map(f => path.join(saida, f));
  assert.equal(arquivos.length, 3);

  const browser = await chromium.launch();
  try {
    const page = await browser.newPage(); const erros = [];
    page.on('pageerror', e => erros.push(e.message)); page.on('console', m => m.type() === 'error' && erros.push(m.text()));
    await page.goto(pathToFileURL(path.join(raiz, 'editor-telas/index.html')).href);
    const antes = await page.evaluate(() => project.screens.length);
    await page.setInputFiles('#fileOpen', arquivos);
    await page.waitForFunction(n => project.screens.length === n, antes + 3);
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});
