#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { resolverFonte } from './fonte.js';
import { subirApp } from './servidor.js';
import { descobrirRotas } from './rotas.js';
import { capturarRota } from './capturar.js';
import { criarProjetoTextos, aplicarProjeto } from '../texto/projeto.js';
import { textosDinamicos } from '../texto/dinamicos.js';

const AJUDA = `Uso:
  importella <pasta ou link> [--saida pasta] [--max n] [--confio]
      Sobe a aplicação, captura cada rota e grava um .json por tela (importável no editor).
  importella textos <pasta ou link> [--saida pasta] [--confio] [--sem-app]
      Extrai os textos de um site de HTML puro para textos.json (abra texto/index.html para reescrevê-los).
  importella aplicar <textos.json> --idioma <pt|en> [--saida pasta]
      Grava uma cópia do código-fonte com as trocas do idioma.
  --confio  necessário para links remotos: clonar e rodar o código de outra pessoa executa os scripts dela`;

export function lerArgs(argv) {
  const o = { comando: 'telas', alvo: null, saida: null, max: 30, confio: false, semApp: false, idioma: null };
  if (['textos', 'aplicar'].includes(argv[0])) { o.comando = argv[0]; argv = argv.slice(1); }
  const valor = (i, flag) => { if (i >= argv.length || argv[i].startsWith('--')) throw new Error(`${flag} precisa de um valor.`); return argv[i]; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--saida') o.saida = valor(++i, a);
    else if (a === '--idioma') o.idioma = valor(++i, a);
    else if (a === '--max') { o.max = parseInt(valor(++i, a), 10); if (!(o.max >= 1)) throw new Error('--max precisa ser um número maior que 0.'); }
    else if (a === '--confio') o.confio = true;
    else if (a === '--sem-app') o.semApp = true;
    else if (a === '-h' || a === '--help') o.ajuda = true;
    else if (!o.alvo) o.alvo = a;
  }
  return o;
}

export function slug(url, usados) {
  let s = new URL(url).pathname.replace(/\.html?$/i, '').replace(/^\/+|\/+$/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'inicio';
  let n = s, i = 2;
  while (usados.has(n)) n = `${s}-${i++}`;
  usados.add(n);
  return n;
}

// Sobe o app, executa `fn({app, browser})` e sempre derruba tudo (inclusive no Ctrl+C).
async function comApp(dir, fn) {
  let app, browser;
  const sair = async () => { await app?.parar(); process.exit(130); };
  for (const s of ['SIGINT', 'SIGTERM']) process.once(s, sair);
  try {
    console.log('Subindo a aplicação…');
    app = await subirApp(dir);
    browser = await chromium.launch();
    return await fn({ app, browser });
  } finally {
    for (const s of ['SIGINT', 'SIGTERM']) process.off(s, sair);
    if (browser) await browser.close();
    if (app) await app.parar();
  }
}

async function telas(o) {
  const { dir } = await resolverFonte(o.alvo, { confio: o.confio });
  const saida = o.saida || 'importella-out';
  return comApp(dir, async ({ app, browser }) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    const { rotas, cortadas } = await descobrirRotas(app.url, page, { max: o.max });
    if (cortadas) console.log(`Aviso: ${cortadas} rota(s) ficaram de fora (limite --max ${o.max}).`);
    fs.mkdirSync(saida, { recursive: true });
    const usados = new Set(); let gravadas = 0;
    for (const url of rotas) {
      const r = await capturarRota(browser, url);
      if (!r.ok) { console.log(`✗ ${new URL(url).pathname}: ${r.motivo} (pulada)`); continue; }
      const arq = slug(url, usados) + '.json';
      fs.writeFileSync(path.join(saida, arq), JSON.stringify(r.captura));
      gravadas++;
      console.log(`✓ ${arq} (${r.captura.screen.els.length} elementos)`);
      if (r.captura.falhas) console.log(`  Aviso: ${r.captura.falhas.length} imagem(ns) não vieram embutidas (o Ingamen Studio pede a pasta do repositório ao abrir): ${r.captura.falhas.slice(0, 4).join('; ')}`);
    }
    console.log(`${gravadas} de ${rotas.length} telas em ${path.resolve(saida)}`);
    return gravadas ? 0 : 1;
  });
}

async function textos(o) {
  const { dir } = await resolverFonte(o.alvo, { confio: o.confio });
  const saida = o.saida || 'importella-out', proj = criarProjetoTextos(dir);
  proj.dinamicos = [];
  if (!o.semApp && proj.itens.length) {
    try {
      await comApp(dir, async ({ app, browser }) => {
        const page = await browser.newPage();
        const { rotas } = await descobrirRotas(app.url, page, { max: 10 });
        const vistos = new Set();
        for (const url of rotas) {
          const r = await capturarRota(browser, url);
          if (r.ok) textosDinamicos(proj.itens, r.captura).forEach(t => vistos.add(t));
        }
        proj.dinamicos = [...vistos];
      });
    } catch (e) { proj.avisos.push(`Não consegui subir o app para checar textos dinâmicos: ${e.message}`); }
  }
  if (proj.dinamicos.length) proj.avisos.push(`${proj.dinamicos.length} texto(s) aparecem na página mas não no código (montados por JavaScript); a troca automática não os alcança: ${proj.dinamicos.slice(0, 5).map(t => `"${t}"`).join(', ')}`);
  fs.mkdirSync(saida, { recursive: true });
  const arq = path.join(saida, 'textos.json');
  fs.writeFileSync(arq, JSON.stringify(proj, null, 1));
  console.log(`${proj.itens.length} textos em ${path.resolve(arq)}`);
  proj.avisos.forEach(a => console.log('Aviso: ' + a));
  return proj.itens.length ? 0 : 1;
}

async function aplicar(o) {
  if (!o.idioma) throw new Error('Diga o idioma: --idioma pt (ou en).');
  const proj = JSON.parse(fs.readFileSync(o.alvo, 'utf8'));
  if (!proj.idiomas?.includes(o.idioma)) throw new Error(`Idioma "${o.idioma}" não existe neste arquivo (${(proj.idiomas || []).join(', ')}).`);
  const saida = o.saida || `importella-out/${o.idioma}`;
  const r = aplicarProjeto(proj, o.idioma, saida);
  console.log(`${r.trocados} texto(s) trocado(s) em ${path.resolve(saida)}`);
  r.avisos.forEach(a => console.log('Aviso: ' + a));
  return 0;
}

async function main() {
  try {
    const o = lerArgs(process.argv.slice(2));
    if (o.ajuda || !o.alvo) { console.log(AJUDA); return o.ajuda ? 0 : 1; }
    return await { telas, textos, aplicar }[o.comando](o);
  } catch (e) {
    console.error(e.message);
    return 1;
  }
}

process.exitCode = await main();
