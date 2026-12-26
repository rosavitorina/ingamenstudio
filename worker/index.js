// Entrada do Worker: /api/importar roda aqui; todo o resto são os arquivos do site.
import captura from '../editor-telas/captura.js';   // como texto (regra "Text" no wrangler.jsonc)
import { tratarImportar } from './importar.js';

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/importar') return tratarImportar(request, env, captura, ctx);
    if (pathname.startsWith('/api/')) return new Response('{"erro":"rota"}', { status: 404, headers: { 'content-type': 'application/json' } });
    // O Google pede o arquivo com .html e não aceita o redirecionamento que os assets fazem para tirar a extensão.
    if (pathname === '/google904984929db2c554.html') {
      return env.ASSETS.fetch(new Request(new URL('/google904984929db2c554', request.url), request));
    }
    return env.ASSETS.fetch(request);
  },
};
