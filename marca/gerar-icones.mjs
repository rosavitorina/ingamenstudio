// Gera os ícones do atalho a partir da marca da landing: node marca/gerar-icones.mjs
// A marca (moldura + flor) é copiada da própria página, então as cores acompanham o tema.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const browser = await chromium.launch();
// [arquivo, lado em px, quanto do lado a marca ocupa]. O "maskable" pode ser cortado em círculo: marca menor, com margem.
for (const [nome, lado, ocupa] of [['icone-192.png', 192, .68], ['icone-512.png', 512, .68], ['icone-maskable-512.png', 512, .5]]) {
  const page = await browser.newPage({ viewport: { width: lado, height: lado } });
  await page.goto(pathToFileURL(path.join(aqui, '../index.html')).href);
  await page.evaluate(({ lado, ocupa }) => {
    const marca = document.querySelector('header.palco .logo .marca').cloneNode(true);
    const fundo = document.createElement('div');
    fundo.className = 'logo';
    fundo.style.cssText = 'position:fixed;inset:0;z-index:9999;background:#0e0b0c;display:grid;place-items:center';
    marca.style.cssText = `width:${lado * ocupa}px;height:${lado * ocupa}px`;
    fundo.append(marca); document.body.append(fundo);
  }, { lado, ocupa });
  await page.screenshot({ path: path.join(aqui, nome), clip: { x: 0, y: 0, width: lado, height: lado } });
  await page.close();
}
await browser.close();
