import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const aqui = path.dirname(fileURLToPath(import.meta.url));
export const URL_ESTUDIO = pathToFileURL(path.resolve(aqui, '../../editor-telas/index.html')).href;

// Abre o estúdio limpo (sem projeto salvo) e junta erros de console/página em `erros`.
export async function abrirEstudio({ largura = 1600, altura = 1000, vazio = true, url = URL_ESTUDIO, args = [], semPadrao = [] } = {}) {
  const browser = await chromium.launch({ args, ignoreDefaultArgs: semPadrao });
  const page = await browser.newPage({ viewport: { width: largura, height: altura } });
  const erros = [];
  page.on('pageerror', e => erros.push(e.message));
  page.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && erros.push(m.text()));
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('body[data-pronto]');   // a inicialização é assíncrona e termina ajustando o zoom
  if (vazio) await page.evaluate(() => { scr().els.length = 0; sel = []; commit(); render(); });   // o projeto inicial vem com um template
  return { browser, page, erros };
}

// Auditoria de controles: para cada chave da paleta, muda cada controle do Inspetor
// e devolve os que não alteraram nem o canvas nem o HTML exportado ("de enfeite").
export function auditarControles(page, chaves) {
  return page.evaluate(async chaves => {
    const achados = [];
    const preparar = key => {
      const S = scr(); S.els.length = 0; sel = [];
      addAt(key, S.w / 2, S.h / 2);
      const el = byId(sel[0]);
      // condições para os campos dependentes terem efeito visível
      if (el.kind === 'image') el.p.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
      el.p.borderW = 2; el.p.shadow.on = true; if (isTextual(el)) el.p.strokeW = 1; /* sem espessura, a cor do contorno não muda nada */ el.p.fill = Object.assign(el.p.fill, { type: 'linear', c1: '#ff0000', c2: '#0000ff', angle: 90 });
      render();
      return el;
    };
    const mudar = c => {
      if (c.type === 'checkbox') c.checked = !c.checked;
      else if (c.type === 'number') {
        const v = parseFloat(c.value) || 0, passo = parseFloat(c.step) < 1 ? 0.3 : 7, max = c.max === '' ? Infinity : parseFloat(c.max);
        c.value = String(v + passo > max ? v - passo : v + passo);
      }
      else if (c.type === 'color') c.value = c.value.toLowerCase() === '#123456' ? '#654321' : '#123456';
      else if (c.tagName === 'SELECT' && c.dataset.k === 'p.shape') c.value = c.value === 'triangle' ? 'diamond' : 'triangle';
      else if (c.tagName === 'SELECT') { const o = [...c.options]; const i = o.findIndex(x => x.selected); c.selectedIndex = (i + 1) % o.length; }
      else c.value = c.value + 'x';
      c.dispatchEvent(new Event('input', { bubbles: true }));
      c.dispatchEvent(new Event('change', { bubbles: true }));
    };
    for (const key of chaves) {
      const chavesCampos = (() => { preparar(key); return [...document.querySelectorAll('#right [data-k]')].map(c => c.dataset.k); })();
      for (const k of new Set(chavesCampos)) {
        if (k === 'x' || k === 'y') { /* posição: vale também */ }
        preparar(key);
        const c = document.querySelector(`#right [data-k="${CSS.escape(k)}"]`); if (!c) continue;
        const antes = elsBox.innerHTML + '\n' + exportHTML();
        const ant = JSON.stringify(project);
        mudar(c);
        const depois = elsBox.innerHTML + '\n' + exportHTML();
        if (antes === depois) achados.push({ key, k, mudouJSON: ant !== JSON.stringify(project) });
      }
    }
    return achados;
  }, chaves);
}

// Retângulo (em pixels da janela) do elemento no canvas.
export const retanguloDe = (page, id) => page.evaluate(id => {
  const r = document.querySelector(`#els [data-id="${id}"]`).getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height, cx: r.left + r.width / 2, cy: r.top + r.height / 2 };
}, id);
// Ponto em coordenadas do projeto -> janela.
export const doProjeto = (page, x, y) => page.evaluate(([x, y]) => {
  const r = stage.getBoundingClientRect(); return { x: r.left + x * zoom, y: r.top + y * zoom };
}, [x, y]);
export const els = page => page.evaluate(() => scr().els.map(e => ({ id: e.id, name: e.name, kind: e.kind, x: e.x, y: e.y, w: e.w, h: e.h, hidden: e.hidden, locked: e.locked, rot: e.p.rot, text: e.p.text })));
export const selecionados = page => page.evaluate(() => [...sel]);
// Adiciona pela paleta (clique no tile) e devolve o id do novo elemento.
export async function adicionar(page, chave) {
  const aba = chave.startsWith('shape:') ? 'shape' : chave.startsWith('icon:') ? 'icon' : 'comp';
  await page.click(`#tabs [data-tab="${aba}"]`);
  await page.click(`.tile[data-key="${chave}"]`);
  return page.evaluate(() => sel[0]);
}

/* Nada da caixa (diálogo, painel, toast) escapa dela nem fica cortado: o retângulo de cada nó é recortado pelos
   ancestrais com overflow diferente de visible até a caixa (uma lista que rola pode esconder itens abaixo do fim dela),
   e na vertical também pela caixa, quando ela rola. Na largura, todo nó em bloco com scrollWidth > clientWidth conta
   como cortado (a rolagem horizontal esconderia o texto), menos campos de formulário (o valor digitado rola dentro do campo; o código exportado rola de propósito). */
export function nadaForaDaCaixa(page, seletor) {
  return page.evaluate(sel => {
    const caixa = document.querySelector(sel), cb = caixa.getBoundingClientRect(), csCaixa = getComputedStyle(caixa);
    const nome = n => n.id ? '#' + n.id : n.tagName.toLowerCase() + (n.className && typeof n.className === 'string' ? '.' + n.className.trim().split(/\s+/).join('.') : '');
    const fora = new Set();
    for (const n of [caixa, ...caixa.querySelectorAll('*')]) {
      const cs = getComputedStyle(n);
      if (cs.display === 'none' || cs.visibility === 'hidden') continue;
      if (!['TEXTAREA', 'INPUT', 'SELECT'].includes(n.tagName) && cs.display !== 'inline' && n.clientWidth && n.scrollWidth > n.clientWidth + 1) fora.add(nome(n));
      if (n === caixa) continue;
      const r = n.getBoundingClientRect(); if (!r.width && !r.height) continue;
      let [x0, x1, y0, y1] = [r.left, r.right, r.top, r.bottom];
      for (let a = n.parentElement; a && a !== caixa; a = a.parentElement) {
        const ca = getComputedStyle(a), ar = a.getBoundingClientRect();
        if (ca.overflowX !== 'visible') { x0 = Math.max(x0, ar.left); x1 = Math.min(x1, ar.right); }
        if (ca.overflowY !== 'visible') { y0 = Math.max(y0, ar.top); y1 = Math.min(y1, ar.bottom); }
      }
      if (csCaixa.overflowY !== 'visible') { y0 = Math.max(y0, cb.top); y1 = Math.min(y1, cb.bottom); }
      if (x1 <= x0 || y1 <= y0) continue;   // escondido por quem rola: aparece rolando
      if (x0 < cb.left - 1 || x1 > cb.right + 1 || y0 < cb.top - 1 || y1 > cb.bottom + 1) fora.add(nome(n));
    }
    return { fora: [...fora], rolaPagina: document.documentElement.scrollWidth > innerWidth,
      cabe: cb.top >= -1 && cb.left >= -1 && cb.bottom <= innerHeight + 1 && cb.right <= innerWidth + 1 };
  }, seletor);
}
