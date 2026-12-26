import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirEstudio } from './helpers/estudio.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Contraste WCAG entre duas cores "rgb(r, g, b)".
const lum = c => { const [r, g, b] = c.match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }); return .2126 * r + .7152 * g + .0722 * b; };
const contraste = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };

test('o estúdio não usa mais o índigo/roxo antigo', () => {
  const css = fs.readFileSync(path.join(raiz, 'editor-telas/estilo.css'), 'utf8').toLowerCase();
  for (const velha of ['#7c83ff', '#5b62e6', '#262b48', '#20243a', '#6366f1', '#8b5cf6']) assert.ok(!css.includes(velha), `ainda usa ${velha}`);
});

test('cores da interface seguem a marca e têm contraste legível (texto em vinho nunca sobre fundo escuro)', async () => {
  const { browser, page, erros } = await abrirEstudio({ vazio: false });
  try {
    const c = await page.evaluate(() => {
      const cs = (sel, prop) => getComputedStyle(document.querySelector(sel))[prop];
      const brand = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
      return {
        fundo: cs('body', 'backgroundColor'), texto: cs('body', 'color'), painel: cs('#top', 'backgroundColor'),
        logo: cs('#top .logo', 'color'), primario: cs('button.pri', 'backgroundColor'), primarioTexto: cs('button.pri', 'color'),
        vinho: brand('--vinho'), rosa: brand('--rosa'),
        topo: ['--topo-ini', '--topo-meio', '--topo-fim'].map(brand), rosaPainel: ['--rosa-claro', '--rosa-meio', '--rosa-fundo'].map(brand), tinta: brand('--tinta'),
        textoPainel: cs('#left', 'color'), tabs: cs('.tabs button', 'color'), h4: cs('.pane h4', 'color'),
      };
    });
    assert.ok(contraste(c.texto, c.fundo) >= 7, `texto/fundo ${contraste(c.texto, c.fundo).toFixed(1)}`);
    assert.ok(contraste(c.primarioTexto, c.primario) >= 7, `texto/botão primário ${contraste(c.primarioTexto, c.primario).toFixed(1)}`);
    // o cabeçalho é um degradê rosa pastel; o logo é bordô bem escuro (tinta) e legível em todas as paradas
    const rgb = h => { const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255})`; };
    for (const cor of c.topo) assert.ok(contraste(c.logo, rgb(cor)) >= 4.5, `logo/cabeçalho ${cor} ${contraste(c.logo, rgb(cor)).toFixed(1)}`);
    // painel de ferramentas rosa pastel: texto escuro (tinta) legível em todas as paradas do degradê
    for (const cor of c.rosaPainel) for (const t of [c.textoPainel, c.tabs, c.h4]) assert.ok(contraste(t, rgb(cor)) >= 4.5, `texto ${t} sobre ${cor} ${contraste(t, rgb(cor)).toFixed(1)}`);
    assert.equal(c.primario, 'rgb(116, 27, 47)');   // bordô (tema sakura)
    assert.equal(c.logo, 'rgb(58, 10, 22)');         // logo em tinta sobre o degradê rosa do cabeçalho
    // texto vinho sobre fundo escuro: o vinho (#5c0f2e) sobre o preto da interface não passa de 1,5:1
    assert.ok(contraste('rgb(92, 15, 46)', c.fundo) < 2, 'sanidade: vinho em fundo escuro é ilegível, por isso não é usado como cor de texto');
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('nenhum texto da interface usa vinho como cor sobre fundo escuro', () => {
  const css = fs.readFileSync(path.join(raiz, 'editor-telas/estilo.css'), 'utf8');
  const regras = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)];
  for (const [, seletor, corpo] of regras) {
    const cor = corpo.match(/(?:^|;)\s*color:\s*([^;]+)/);
    if (cor && /var\(--(acc2|vinho|bordo)|#5c0f2e|#741b2f/i.test(cor[1])) assert.fail(`texto em vinho em "${seletor.trim()}"`);
  }
});

test('os quatro temas têm texto legível e bordas de campo visíveis em todas as paradas dos degradês', async () => {
  const { browser, page, erros } = await abrirEstudio({ vazio: false });
  try {
    for (const tema of ['rosa', 'grafite', 'verde', 'bordo']) {
      const c = await page.evaluate(t => {
        trocarTema(t);
        const sonda = document.createElement('i'); document.body.append(sonda);
        const cor = v => { sonda.style.color = `var(${v})`; return getComputedStyle(sonda).color; };
        const cs = (sel, prop) => getComputedStyle(document.querySelector(sel))[prop];
        const r = {
          tema: document.documentElement.dataset.tema || 'rosa',
          fundos: ['--topo-ini', '--topo-meio', '--topo-fim', '--col-ini', '--col-meio', '--col-fim'].map(cor),
          textos: [cs('#left', 'color'), cs('.tabs button', 'color'), cs('.pane h4', 'color'), cs('#top .logo', 'color'), cs('#top button', 'color'), cs('#right', 'color')],
          campo: cor('--s-campo'), campoBorda: cor('--s-campo-borda'), ph: cor('--s-ph'), texto: cor('--s-texto'),
          pri: cs('#top button.pri', 'backgroundColor'), priTexto: cs('#top button.pri', 'color'), foco: cor('--s-foco'),
        };
        sonda.remove(); return r;
      }, tema);
      assert.equal(c.tema, tema);
      for (const f of c.fundos) {
        for (const t of c.textos) assert.ok(contraste(t, f) >= 4.5, `${tema}: texto ${t} sobre ${f} ${contraste(t, f).toFixed(2)}`);
        assert.ok(contraste(c.campoBorda, f) >= 3, `${tema}: borda do campo sobre ${f} ${contraste(c.campoBorda, f).toFixed(2)}`);
        assert.ok(contraste(c.foco, f) >= 3, `${tema}: foco sobre ${f} ${contraste(c.foco, f).toFixed(2)}`);
      }
      assert.ok(contraste(c.texto, c.campo) >= 4.5, `${tema}: texto do campo`);
      assert.ok(contraste(c.ph, c.campo) >= 4.5, `${tema}: dica do campo ${contraste(c.ph, c.campo).toFixed(2)}`);
      assert.ok(contraste(c.campoBorda, c.campo) >= 3, `${tema}: borda/fundo do campo`);
      assert.ok(contraste(c.priTexto, c.pri) >= 4.5, `${tema}: botão principal ${contraste(c.priTexto, c.pri).toFixed(2)}`);
    }
    assert.deepEqual(erros, []);
  } finally { await browser.close(); }
});

test('o tema escolhido fica salvo e volta ao reabrir, sem piscar o rosa', async () => {
  const { browser, page } = await abrirEstudio({ vazio: false });
  try {
    await page.click('#top [data-act=tema]');
    await page.click('#mbox [data-tema=verde]');
    assert.equal(await page.getAttribute('#mbox [data-tema=verde]', 'aria-pressed'), 'true');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.tema), 'verde');
    await page.reload();
    assert.equal(await page.evaluate(() => document.documentElement.dataset.tema), 'verde');
    await page.click('#top [data-act=tema]');
    await page.click('#mbox [data-tema=rosa]');
    assert.equal(await page.evaluate(() => document.documentElement.dataset.tema ?? null), null);
    assert.equal(await page.evaluate(() => localStorage.getItem('importella:tema')), null);
  } finally { await browser.close(); }
});

test('o logo do topo leva de volta para a página inicial', async () => {
  const { browser, page } = await abrirEstudio({ vazio: false });
  try {
    const logo = await page.$eval('#top a.logo', a => ({ href: a.getAttribute('href'), nome: a.getAttribute('aria-label'), cor: getComputedStyle(a).color, sublinhado: getComputedStyle(a).textDecorationLine }));
    assert.equal(logo.href, '../index.html');
    assert.equal(logo.nome, 'Ingamen Studio, voltar à página inicial');
    assert.equal(logo.cor, 'rgb(58, 10, 22)', 'mesma tinta de antes, sem cor de link');
    assert.equal(logo.sublinhado, 'none');
    await page.focus('#top a.logo');
    assert.notEqual(await page.$eval('#top a.logo', a => getComputedStyle(a).outlineStyle), 'none', 'foco visível');
  } finally { await browser.close(); }
});