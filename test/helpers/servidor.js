// Servidor estático mínimo para os testes que precisam de http (service worker não roda em file://).
// Imita o Cloudflare: pasta entrega o index.html dela e ".../index.html" redireciona (307) para a pasta.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8' };

// trocar: { '/caminho': 'conteúdo' } responde esse conteúdo no lugar do arquivo (para simular um deploy novo).
export async function subirServidor(raiz) {
  const trocar = {};
  const server = http.createServer((req, res) => {
    const caminho = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (caminho.endsWith('/index.html')) { res.writeHead(307, { Location: caminho.slice(0, -'index.html'.length) }); return res.end(); }
    const cab = tipo => ({ 'Content-Type': tipo, 'Cache-Control': 'public, max-age=0, must-revalidate' });
    if (caminho in trocar) { res.writeHead(200, cab('text/html; charset=utf-8')); return res.end(trocar[caminho]); }
    let arq = path.join(raiz, caminho);
    if (!arq.startsWith(raiz)) { res.writeHead(403); return res.end(); }
    if (caminho.endsWith('/')) arq = path.join(arq, 'index.html');
    fs.readFile(arq, (erro, dados) => {
      if (erro) { res.writeHead(404); return res.end('não achei'); }
      res.writeHead(200, cab(TIPOS[path.extname(arq)] || 'application/octet-stream')); res.end(dados);
    });
  });
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  return {
    url: `http://127.0.0.1:${server.address().port}`, trocar,
    fechar: () => new Promise(ok => { server.close(ok); server.closeAllConnections(); }),
  };
}
