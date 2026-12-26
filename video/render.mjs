// Gera um vídeo: abre a página, avança a linha do tempo quadro a quadro (30 fps) e junta os quadros com o ffmpeg.
// Uso:
//   node video/render.mjs                                   (o reel vertical, reel.html)
//   node video/render.mjs --pagina como-foi-feito.html      (o vídeo deitado da landing)
//   ... --quadros 0,90,180                                  (só alguns quadros em PNG, para conferir)
//   ... --voz video/voz                                     (junta os áudios 01.mp3, 02.mp3... um por cena; a cena dura o que o áudio durar)
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const aqui = path.dirname(fileURLToPath(import.meta.url));
const arg = n => process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : null;
const FPS = 30, PASTA = path.join(aqui, 'quadros');
const PAGINA = arg('--pagina') || 'reel.html';
const SAIDAS = { 'reel.html': 'importella-reel.mp4', 'como-foi-feito.html': 'como-foi-feito.mp4' };
const so = arg('--quadros') ? arg('--quadros').split(',').map(Number) : null;

// voz: um arquivo por cena, em ordem (01.mp3, 02.mp3...); cada cena ganha a duração do áudio + uma folga
const vozDir = arg('--voz'), FOLGA = 0.6;
let audios = [];
if (vozDir) {
  audios = fs.readdirSync(vozDir).filter(f => /^\d+\.(mp3|wav|m4a|ogg)$/i.test(f)).sort().map(f => path.join(vozDir, f));
  if (!audios.length) { console.error('nenhum áudio 01.mp3, 02.mp3... em', vozDir); process.exit(1); }
}
const duracao = f => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f], { encoding: 'utf8' }).stdout);
const duracoes = audios.map(f => +(duracao(f) + FOLGA).toFixed(2));

fs.rmSync(PASTA, { recursive: true, force: true }); fs.mkdirSync(PASTA);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
const erros = []; page.on('pageerror', e => erros.push(e.message));
const busca = duracoes.length ? '?duracoes=' + duracoes.join(',') : '';
await page.goto(pathToFileURL(path.join(aqui, PAGINA)).href + busca + '#render');
const { w, h } = await page.evaluate(() => ({ w: document.body.offsetWidth, h: document.body.offsetHeight }));
await page.setViewportSize({ width: w, height: h });
await page.evaluate(() => window.pronto);
const total = Math.round(await page.evaluate(() => window.DURACAO) * FPS);
const cenas = await page.evaluate(() => window.CENAS || []);
const lista = so || Array.from({ length: total }, (_, i) => i);
for (const i of lista) {
  await page.evaluate(t => window.irPara(t), i / FPS);
  await page.screenshot({ path: path.join(PASTA, `q${String(i).padStart(4, '0')}.${so ? 'png' : 'jpg'}`), ...(so ? {} : { type: 'jpeg', quality: 93 }) });
  if (!so && i % 150 === 0) console.log(`quadro ${i}/${total}`);
}
await browser.close();
if (erros.length) { console.error('erros na página:', erros); process.exit(1); }
if (!so) {
  const saida = path.join(aqui, 'prontos', SAIDAS[PAGINA] || PAGINA.replace(/\.html$/, '.mp4'));
  const ff = ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(PASTA, 'q%04d.jpg')];
  if (audios.length) {
    // cada áudio começa no início da sua cena
    audios.forEach(f => ff.push('-i', f));
    const atrasos = audios.map((_, i) => `[${i + 1}:a]adelay=${Math.round(((cenas[i] || {}).inicio || 0) * 1000)}:all=1[a${i}]`);
    ff.push('-filter_complex', atrasos.join(';') + ';' + audios.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${audios.length}:normalize=0[voz]`,
      '-map', '0:v', '-map', '[voz]', '-c:a', 'aac', '-b:a', '160k');
  }
  ff.push('-c:v', 'libx264', '-preset', 'slow', '-crf', PAGINA === 'reel.html' ? '18' : '25', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida);
  const r = spawnSync('ffmpeg', ff, { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
  fs.rmSync(PASTA, { recursive: true, force: true });
  console.log('pronto:', saida, cenas.length ? `(${cenas.map(c => c.duracao).join(' + ')} s)` : '');
}
