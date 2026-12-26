import fs from 'node:fs';
import path from 'node:path';
import { extrairTextos } from './extrair.js';

const PULAR = new Set(['node_modules', '.git', 'importella-out']);
const NAO_LIDOS = /\.(jsx|tsx|vue|svelte|astro|ejs|hbs|php|njk|liquid)$/i;
const ehHtml = f => /\.html?$/i.test(f);

function listar(dir, base = dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (PULAR.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) listar(p, base, acc); else acc.push(path.relative(base, p).split(path.sep).join('/'));
  }
  return acc;
}

export function criarProjetoTextos(dir, idiomas = ['pt', 'en']) {
  const origem = path.resolve(dir), arquivos = listar(origem), itens = [], avisos = [];
  for (const f of arquivos.filter(ehHtml)) {
    for (const i of extrairTextos(fs.readFileSync(path.join(origem, f), 'utf8'), f)) {
      itens.push({ ...i, traducoes: Object.fromEntries(idiomas.map(l => [l, ''])), revisado: false });
    }
  }
  const fora = arquivos.filter(f => NAO_LIDOS.test(f));
  if (fora.length) avisos.push(`${fora.length} arquivo(s) de framework/template não são lidos nesta versão (só HTML puro): ${fora.slice(0, 5).join(', ')}${fora.length > 5 ? '…' : ''}`);
  if (!itens.length) avisos.push('Nenhum texto encontrado em arquivos .html.');
  return { versao: 1, origem, idiomas, itens, avisos };
}

const escTexto = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
const ATTRS = new Set(['alt', 'aria-label', 'title', 'descricao-pagina']);

// Copia a pasta para `saida` e aplica as traduções do idioma. Nunca altera a origem.
export function aplicarProjeto(proj, idioma, saida) {
  const avisos = []; let trocados = 0;
  fs.mkdirSync(saida, { recursive: true });
  fs.cpSync(proj.origem, saida, { recursive: true, filter: s => !PULAR.has(path.basename(s)) });
  const porArquivo = new Map();
  for (const i of proj.itens) {
    const novo = (i.traducoes?.[idioma] ?? '').trim();
    if (!novo || novo === i.original) continue;
    (porArquivo.get(i.arquivo) || porArquivo.set(i.arquivo, []).get(i.arquivo)).push({ i, novo });
  }
  for (const [arq, lista] of porArquivo) {
    let html = fs.readFileSync(path.join(proj.origem, arq), 'utf8');
    for (const { i, novo } of lista.sort((a, b) => b.i.inicio - a.i.inicio)) {
      if (html.slice(i.inicio, i.fim) !== i.bruto) { avisos.push(`${arq}: não casou "${i.original.slice(0, 40)}" (o código mudou depois da extração); não foi trocado.`); continue; }
      const texto = i.misto ? novo : (ATTRS.has(i.tipo) ? escAttr(novo) : escTexto(novo));
      html = html.slice(0, i.inicio) + texto + html.slice(i.fim); trocados++;
    }
    fs.writeFileSync(path.join(saida, arq), html);
  }
  return { trocados, avisos };
}
