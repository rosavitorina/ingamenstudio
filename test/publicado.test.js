import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// O Cloudflare publica a pasta inteira, menos o que está no .assetsignore.
const raiz = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ler = f => fs.readFileSync(path.join(raiz, f), 'utf8');
const fora = new Set(ler('.assetsignore').split(/\r?\n/).filter(l => l && !l.startsWith('#')));
const paginas = ['index.html', 'editor-telas/index.html', 'texto/index.html', 'alternativa-ao-figma/index.html'].map(ler).join('\n');

test('em video/prontos, vai para o ar só o que alguma página usa', () => {
  const nomes = fs.readdirSync(path.join(raiz, 'video/prontos'));
  assert.ok(nomes.length > 0);
  for (const n of nomes) {
    const f = 'video/prontos/' + n, usado = paginas.includes(f);
    assert.equal(fora.has(f), !usado, usado ? `${f} aparece numa página e não pode estar no .assetsignore` : `nenhuma página usa ${f}: ponha no .assetsignore`);
  }
});
