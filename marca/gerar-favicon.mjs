// Gera o favicon.ico da raiz (16, 32 e 48 px) a partir de marca/icone-512.png: node marca/gerar-favicon.mjs
// O Google mostra esse ícone ao lado do site nos resultados de busca. Rode de novo se o icone-512.png mudar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const fonte = 'data:image/png;base64,' + fs.readFileSync(path.join(aqui, 'icone-512.png')).toString('base64');
const lados = [16, 32, 48];

const browser = await chromium.launch();
const page = await browser.newPage();
const pngs = await page.evaluate(async ({ fonte, lados }) => {
  const img = new Image();
  img.src = fonte;
  await img.decode();
  return lados.map((lado) => {
    const c = document.createElement('canvas');
    c.width = c.height = lado;
    const g = c.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, lado, lado);
    return c.toDataURL('image/png').split(',')[1];
  });
}, { fonte, lados });
await browser.close();

// ICO com as imagens em PNG dentro (aceito por todos os navegadores atuais).
const dados = pngs.map((b) => Buffer.from(b, 'base64'));
const cabecalho = Buffer.alloc(6 + 16 * dados.length);
cabecalho.writeUInt16LE(0, 0);
cabecalho.writeUInt16LE(1, 2);
cabecalho.writeUInt16LE(dados.length, 4);
let deslocamento = cabecalho.length;
dados.forEach((d, i) => {
  const o = 6 + 16 * i;
  cabecalho.writeUInt8(lados[i], o);
  cabecalho.writeUInt8(lados[i], o + 1);
  cabecalho.writeUInt16LE(1, o + 4);
  cabecalho.writeUInt16LE(32, o + 6);
  cabecalho.writeUInt32LE(d.length, o + 8);
  cabecalho.writeUInt32LE(deslocamento, o + 12);
  deslocamento += d.length;
});
fs.writeFileSync(path.join(aqui, '../favicon.ico'), Buffer.concat([cabecalho, ...dados]));
console.log('favicon.ico:', deslocamento, 'bytes');
