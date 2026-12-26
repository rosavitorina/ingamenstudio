// Peças comuns dos vídeos gerados quadro a quadro: captura da Morgan, Studio no tema preto, cursor com clique,
// legenda, tempo e o render com o ffmpeg. Cada roteiro (importar-morgan.mjs, pecas/*.mjs) só diz o que acontece em cada instante.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = n => process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : null;
// --morgan <pasta do site da Morgan>   --quadros 0,150,600 (só PNGs de amostra, sem ffmpeg)
export const args = () => ({
  morgan: path.resolve(arg('--morgan') || path.join(raiz, '../morgan_site')),
  quadros: arg('--quadros') ? arg('--quadros').split(',').map(Number) : null,
});

// Tempo: suave (smoothstep), entre(t,[a,b]) = 0→1 de a até b, mistura de dois pontos, quique no fim de uma queda
export const suave = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
export const entre = (t, [a, b]) => suave((t - a) / (b - a));
export const mistura = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
export const linear = (t, [a, b]) => Math.min(1, Math.max(0, (t - a) / (b - a)));
// queda com quique: 0 = no alto (-altura), 1 = no lugar; passa um pouco do chão e volta
export function queda(k, altura) {
  if (k <= 0) return -altura;
  if (k >= 1) return 0;
  if (k < .6) { const q = k / .6; return -altura * (1 - q * q); }
  const r = (k - .6) / .4;
  return Math.sin(r * Math.PI) * altura * .12 * (1 - r);
}

// Captura do site da Morgan pela CLI (sem rede); a url fica a do site publicado
export function capturarMorgan(pasta, site = 'https://morgantattoo.com.br/') {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'morgan-cap-'));
  const cli = spawnSync(process.execPath, [path.join(raiz, 'cli/importella.js'), pasta, '--saida', tmp, '--max', '1'], { stdio: 'inherit' });
  if (cli.status) process.exit(cli.status);
  const captura = JSON.parse(fs.readFileSync(path.join(tmp, 'inicio.json'), 'utf8'));
  fs.rmSync(tmp, { recursive: true, force: true });
  captura.url = site;
  return captura;
}

const erros = [];
export async function novaPagina(browser, { W = 1920, H = 1080, tema = 'grafite' } = {}) {
  const p = await browser.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', e => erros.push(e.message));
  if (tema) await p.addInitScript(t => { try { localStorage.setItem('importella:tema', t); } catch {} }, tema);
  return p;
}

// Studio pronto, com o "Por link" respondendo a captura (não gasta o limite nem depende da internet)
export async function abrirEstudio(browser, srvUrl, captura, opcoes) {
  const p = await novaPagina(browser, opcoes);
  await p.route('**/api/importar', r => r.request().method() === 'POST'
    ? r.fulfill({ json: { captura, restantes: 9 } }) : r.fulfill({ json: { restantes: 9 } }));
  await p.goto(srvUrl + '/editor-telas/');
  await p.waitForSelector('body[data-pronto]', { state: 'attached' });
  return p;
}

// Legenda e cursor desenhados por cima da página (o screenshot não mostra o cursor do sistema)
const CSS = `
  #vLeg{position:fixed;left:50%;bottom:56px;z-index:99999;padding:.42em .9em;border-radius:999px;
    background:rgba(20,8,12,.96);color:#fff;font:600 34px/1.2 system-ui,sans-serif;letter-spacing:.01em;white-space:nowrap;
    box-shadow:0 10px 40px rgba(0,0,0,.35);pointer-events:none;transform:translateX(-50%)}
  #vLeg:empty{display:none}
  #vCur{position:fixed;z-index:100001;width:34px;height:34px;pointer-events:none;filter:drop-shadow(0 3px 4px rgba(0,0,0,.45));left:-80px;top:-80px}
  #vOnda{position:fixed;z-index:100000;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;pointer-events:none;
    border:3px solid #e8799a;background:rgba(232,121,154,.18);display:none}`;
const CURSOR = `<svg id="vCur" viewBox="0 0 24 24"><path d="M4 2l15 11-6.5 1.2L16 21l-3 1.4-3.4-6.8L5 19.5z" fill="#fff" stroke="#111" stroke-width="1.4" stroke-linejoin="round"/></svg><div id="vOnda"></div>`;
export async function camada(p, { cursor = true, fonte = 34 } = {}) {
  await p.addStyleTag({ content: CSS + `#vLeg{font-size:${fonte}px;bottom:${fonte * 1.6}px}` });
  await p.evaluate(c => { const d = document.createElement('div'); d.id = 'vLeg'; document.body.append(d); if (c) document.body.insertAdjacentHTML('beforeend', c); }, cursor ? CURSOR : '');
}
// k: 0→1 faz a legenda entrar subindo (1 = parada no lugar)
export const legenda = (p, txt, k = 1) => p.evaluate(([t, k]) => {
  const d = document.getElementById('vLeg'); if (d.textContent !== t) d.textContent = t;
  d.style.opacity = k; d.style.transform = `translate(-50%, ${(1 - k) * 40}px)`;
}, [txt, k]);
// clique: null = sem onda; 0→1 = o anel cresce e some no ponto do cursor
export const cursor = (p, x, y, clique = null) => p.evaluate(([x, y, k]) => {
  const c = document.getElementById('vCur'); c.style.left = x + 'px'; c.style.top = y + 'px';
  c.style.transform = k != null && k < .3 ? `scale(${1 - .15 * Math.sin(k / .3 * Math.PI)})` : '';
  const o = document.getElementById('vOnda');
  if (k == null || k >= 1) { o.style.display = 'none'; return; }
  Object.assign(o.style, { display: 'block', left: x + 4 + 'px', top: y + 4 + 'px', opacity: 1 - k, transform: `scale(${.3 + 1.5 * k})` });
}, [x, y, clique]);
// Clique em [t0, t0+dur]: null antes e depois, 0→1 durante
export const onda = (t, t0, dur = .5) => t < t0 || t > t0 + dur ? null : (t - t0) / dur;
// Centro (ou um ponto a 40px da esquerda) de um elemento na tela
export const centro = (p, sel, esquerda = false) => p.$eval(sel, (e, esq) => {
  const r = e.getBoundingClientRect(); return { x: r.left + (esq ? Math.min(40, r.width / 2) : r.width / 2), y: r.top + r.height / 2 };
}, esquerda);
// Pausa as animações CSS e põe todas no instante ms (o quadro fica igual em qualquer PC)
export const congelar = (p, ms) => p.evaluate(ms => document.getAnimations().forEach(a => { a.pause(); a.currentTime = ms; }), ms);

// Quadro a quadro: desenhar(t, i) deixa a página certa no instante t e a devolve; depois o ffmpeg junta tudo.
// Com amostras (--quadros), grava PNGs na pasta e não gera o vídeo.
export async function renderizar({ segundos, saida, desenhar, amostras = null, fps = 30, crf = 24, largura = null }) {
  const pasta = saida.replace(/\.mp4$/, '-quadros');
  fs.rmSync(pasta, { recursive: true, force: true }); fs.mkdirSync(pasta, { recursive: true });
  const total = Math.round(segundos * fps);
  const lista = amostras || Array.from({ length: total }, (_, i) => i);
  for (const i of lista) {
    const p = await desenhar(i / fps, i);
    await p.screenshot({ path: path.join(pasta, `q${String(i).padStart(4, '0')}.${amostras ? 'png' : 'jpg'}`), ...(amostras ? {} : { type: 'jpeg', quality: 92 }) });
    if (!amostras && i % 60 === 0) console.log(`${path.basename(saida)}: quadro ${i}/${total}`);
  }
  if (erros.length) { console.error('erros nas páginas:', erros); process.exit(1); }
  if (amostras) { console.log('amostras em', pasta); return; }
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', path.join(pasta, 'q%04d.jpg'),
    ...(largura ? ['-vf', `scale=${largura}:-2:flags=lanczos`] : []),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-an', saida], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
  fs.rmSync(pasta, { recursive: true, force: true });
  console.log('pronto:', saida, (fs.statSync(saida).size / 1e6).toFixed(2) + ' MB');
}

// Como congelar, mas cada animação conta do primeiro quadro em que apareceu: as que nascem no meio do vídeo
// (um clique abre a gaveta) também andam, em vez de já aparecerem no fim.
export const congelarDesde = (p, ms) => p.evaluate(ms => document.getAnimations().forEach(a => {
  a.__t0 ??= ms; a.pause(); a.currentTime = ms - a.__t0;
}), ms);

// A cena do Studio: modal "Por link", digita o endereço, importa, dá zoom no topo e monta o header peça por peça.
// T = { modal, digita:[a,b], clica, zoom:[a,b], some:[a,b], monta:[a,b], fim } (segundos); leg = as três legendas.
export async function cenaMontagem(studio, T, { link = 'morgantattoo.com.br', zoomAlvo = .62, fonte = 34,
  leg = ['Cole o link de qualquer site', 'Ele vira uma tela editável', 'Monte e edite peça por peça'] } = {}) {
  await camada(studio, { fonte });
  let fase = 0, pecas = [], alvoCampo, alvoBotao, zoomFit, legAntes = '', legDesde = 0;
  const CUR0 = { x: studio.viewportSize().width * .57, y: studio.viewportSize().height * .6 };
  return async t => {
    if (fase === 0 && t >= T.modal) {
      await studio.evaluate(() => showCapture()); fase = 1;
      alvoCampo = await centro(studio, '#linkUrl', true); alvoBotao = await centro(studio, '#linkBtn');
    }
    if (fase === 1) {
      const n = Math.round(link.length * linear(t, T.digita));
      await studio.evaluate(v => { const c = document.getElementById('linkUrl'); if (c.value !== v) c.value = v; }, link.slice(0, n));
      if (t >= T.clica) {
        await studio.click('#linkBtn');
        await studio.waitForFunction(() => scr().els.length > 100);
        zoomFit = await studio.evaluate(() => zoom);
        pecas = await studio.evaluate(() => scr().els.filter(e => e.y < 716 && e.y + e.h > 0 && e.h > 40)   // o topo, sem as faixas finas
          .sort((a, b) => (a.kind === 'text') - (b.kind === 'text') || b.w * b.h - a.w * a.h).map(e => ({ id: e.id, y: e.y })));
        fase = 2;
      }
    }
    // cursor: do meio até o campo, do campo até o botão (clica) e sai de cena
    const c = !alvoCampo ? CUR0
      : t < T.digita[0] ? mistura(CUR0, alvoCampo, entre(t, [T.modal, T.digita[0]]))
      : t < T.digita[1] ? alvoCampo
      : t < T.clica ? mistura(alvoCampo, alvoBotao, entre(t, [T.digita[1], T.clica - .15]))
      : t < T.zoom[0] ? alvoBotao : { x: -80, y: -80 };
    await cursor(studio, c.x, c.y, onda(t, T.clica - .15, .55));
    if (fase >= 2) {
      const z = zoomFit + (zoomAlvo - zoomFit) * entre(t, T.zoom);
      await studio.evaluate(z => { if (Math.abs(zoom - z) > 1e-4) { setZoom(z); vp.scrollTop = 0; vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2; } }, z);
      // as peças do topo somem juntas e voltam uma a uma, caindo com um quique (a que entra fica selecionada)
      const some = entre(t, T.some), dur = (T.monta[1] - T.monta[0]) / pecas.length;
      const estado = pecas.map((p, i) => {
        if (t < T.monta[0]) return { id: p.id, hidden: some >= 1, y: p.y - 24 * some };
        const k = linear(t, [T.monta[0] + i * dur, T.monta[0] + i * dur + dur * 2.2]);
        return { id: p.id, hidden: k <= 0, y: p.y + queda(k, 60) };
      });
      const ativa = t >= T.monta[0] && t < T.monta[1] + .4 ? pecas[Math.min(pecas.length - 1, Math.floor((t - T.monta[0]) / dur))].id : null;
      await studio.evaluate(([estado, ativa]) => {
        let mudou = false;
        for (const s of estado) { const e = byId(s.id); if (e.hidden !== s.hidden || Math.abs(e.y - s.y) > .01) { e.hidden = s.hidden; e.y = s.y; mudou = true; } }
        const novaSel = ativa ? [ativa] : [];
        if (novaSel.join() !== sel.join()) { sel = novaSel; render(); } else if (mudou) renderStage();
      }, [estado, ativa]);
    }
    const txt = t < T.clica ? leg[0] : t < T.some[0] ? leg[1] : t < T.fim ? leg[2] : '';
    if (txt !== legAntes) { legAntes = txt; legDesde = t; }
    await legenda(studio, txt, entre(t, [legDesde, legDesde + .35]));
    return studio;
  };
}

// ---- vídeos curtos das peças (1440×810, saem em 1280×720) ----
export const PECA = { W: 1440, H: 810, largura: 1280, crf: 28 };

// Studio preto com a Morgan já importada (sem o modal), zoom no topo da página e a tela centralizada
export async function estudioMorgan(browser, srvUrl, captura, zoomAlvo = .56) {
  const p = await abrirEstudio(browser, srvUrl, captura, PECA);
  await p.evaluate(([c, z]) => { importCapture(c); sel = []; setZoom(z); vp.scrollTop = 0; vp.scrollLeft = (vp.scrollWidth - vp.clientWidth) / 2; render(); }, [captura, zoomAlvo]);
  await p.waitForTimeout(4500);   // o aviso "Página importada" some
  await camada(p, { fonte: 26 });
  await p.addStyleTag({ content: '#vVeu{position:fixed;inset:0;background:#0b0a0b;z-index:100002;pointer-events:none;opacity:0}' });
  await p.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<div id="vVeu"></div>'));
  return p;
}
// Véu preto: 1 = tela toda escura (entra e sai do loop sem salto)
export const veu = (p, k) => p.evaluate(k => {
  const v = document.getElementById('vVeu') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'vVeu' }));
  v.style.cssText = `position:fixed;inset:0;background:#0b0a0b;z-index:100002;pointer-events:none;opacity:${k}`;
}, k);
export const veuLoop = (t, fim, ent = .35, sai = .45) => Math.max(1 - linear(t, [0, ent]), linear(t, [fim - sai, fim]));
// Centro de um elemento do projeto na tela (pelo id)
export const centroEl = (p, id, fx = .5, fy = .5) => p.evaluate(([id, fx, fy]) => {
  const r = document.querySelector(`#els .el[data-id="${id}"]`).getBoundingClientRect(); return { x: r.left + r.width * fx, y: r.top + r.height * fy };
}, [id, fx, fy]);

// Roteiro de legendas: [[t0, texto], ...]; cada troca entra subindo
export function legendas(lista) {
  return t => { let i = -1; lista.forEach(([t0], j) => { if (t >= t0) i = j; }); if (i < 0) return ['', 0]; const [t0, txt] = lista[i]; return [txt, entre(t, [t0, t0 + .35])]; };
}

// Trajeto do cursor: [[t, ponto ou async () => ponto], ...]; entre dois pontos anda suave. Os pontos são resolvidos
// na hora em que o cursor começa a ir até eles (a posição de um elemento pode mudar no caminho).
export function trajeto(chaves) {
  const res = new Map();
  // um ponto que ainda não existe (o painel não abriu) é tentado de novo no quadro seguinte; até lá o cursor espera
  const pega = async i => {
    if (!res.has(i)) { const v = chaves[i][1]; try { res.set(i, typeof v === 'function' ? await v() : v); } catch { return null; } }
    return res.get(i);
  };
  let ultimo = { x: -80, y: -80 };
  return async t => {
    let i = 0; while (i < chaves.length - 1 && t >= chaves[i + 1][0]) i++;
    if (i === chaves.length - 1 || t < chaves[0][0]) return (ultimo = await pega(t < chaves[0][0] ? 0 : i) || ultimo);
    const a = await pega(i) || ultimo, b = await pega(i + 1);
    return (ultimo = b ? mistura(a, b, entre(t, [chaves[i][0], chaves[i + 1][0]])) : a);
  };
}
