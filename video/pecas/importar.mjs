// Peça "Importar": cola o link, a página vira tela e o topo se monta peça por peça (corte curto do vídeo da Morgan).
// Uso: node video/pecas/importar.mjs [--morgan ../morgan_site] [--quadros 0,60,300]
import { chromium } from 'playwright';
import path from 'node:path';
import { subirServidor } from '../../test/helpers/servidor.js';
import { raiz, args, capturarMorgan, abrirEstudio, cenaMontagem, veu, veuLoop, renderizar, PECA } from '../lib.mjs';

const T = { modal: .6, digita: [1.1, 2.5], clica: 2.9, zoom: [3.8, 5.0], some: [5.1, 5.5], monta: [5.7, 10.4], fim: 99 };
const FIM = 12.4;
const { morgan, quadros } = args();
const captura = capturarMorgan(morgan);
const srv = await subirServidor(raiz);
const browser = await chromium.launch();
const p = await abrirEstudio(browser, srv.url, captura, PECA);
const montar = await cenaMontagem(p, T, { zoomAlvo: .5, fonte: 26 });

await renderizar({ segundos: FIM, saida: path.join(raiz, 'video/prontos/importar.mp4'), amostras: quadros, crf: PECA.crf, largura: PECA.largura,
  desenhar: async t => { await montar(t); await veu(p, veuLoop(t, FIM)); return p; } });
await browser.close(); await srv.fechar();
