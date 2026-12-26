// Gera o vídeo: abre reel.html, avança a linha do tempo quadro a quadro (30 fps) e junta os quadros com o ffmpeg.
// Uso: node video/render.mjs [--quadros 0,90,180] (só alguns quadros em PNG, para conferir)
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const aqui = path.dirname(fileURLToPath(import.meta.url));
const FPS = 30, PASTA = path.join(aqui, 'quadros');
const so = process.argv.includes('--quadros') ? process.argv[process.argv.indexOf('--quadros') + 1].split(',').map(Number) : null;
fs.rmSync(PASTA, { recursive: true, force: true }); fs.mkdirSync(PASTA);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
const erros = []; page.on('pageerror', e => erros.push(e.message));
await page.goto(pathToFileURL(path.join(aqui, 'reel.html')).href + '#render');
await page.evaluate(() => window.pronto);
const total = Math.round(await page.evaluate(() => window.DURACAO) * FPS);
const lista = so || Array.from({ length: total }, (_, i) => i);
for (const i of lista) {
  await page.evaluate(t => window.irPara(t), i / FPS);
  await page.screenshot({ path: path.join(PASTA, `q${String(i).padStart(4, '0')}.${so ? 'png' : 'jpg'}`), ...(so ? {} : { type: 'jpeg', quality: 93 }) });
  if (!so && i % 150 === 0) console.log(`quadro ${i}/${total}`);
}
await browser.close();
if (erros.length) { console.error('erros na página:', erros); process.exit(1); }
if (!so) {
  const saida = path.join(aqui, 'importella-reel.mp4');
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(PASTA, 'q%04d.jpg'),
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', saida], { stdio: 'inherit' });
  if (r.status) process.exit(r.status);
  fs.rmSync(PASTA, { recursive: true, force: true });
  console.log('pronto:', saida);
}
