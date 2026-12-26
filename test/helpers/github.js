export const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };

// Simula api.github.com e raw.githubusercontent.com para um repositório (dono/nome). `privado`: exige o token certo.
// passaAdiante: pedido de outro repositório vai para a rota registrada antes (dois repositórios no mesmo teste); sem
// ele, responde 404 como antes (nada sai para a rede de verdade)
export async function simularGithub(page, { privado = false, repo = {}, falhaUma = '', dono = 'dono', nome = 'site', passaAdiante = false } = {}) {
  const R = `/repos/${dono}/${nome}`;
  const chamadas = [], falhou = new Set();
  const tree = Object.keys(repo).map(p => ({ path: p, type: 'blob', size: Buffer.byteLength(repo[p]) })).concat([{ path: 'css', type: 'tree' }]);
  await page.route(/api\.github\.com|raw\.githubusercontent\.com/, route => {
    const req = route.request(), u = new URL(req.url()), auth = req.headers().authorization || '';
    const outro = u.host === 'api.github.com' ? !u.pathname.startsWith(R + '/') && u.pathname !== R : !u.pathname.startsWith(`/${dono}/${nome}/`);
    if (outro && passaAdiante) return route.fallback();
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
    chamadas.push({ host: u.host, path: u.pathname, auth });
    const json = (status, corpo) => route.fulfill({ status, headers: CORS, contentType: 'application/json', body: JSON.stringify(corpo) });
    if (privado && u.host === 'raw.githubusercontent.com') return route.fulfill({ status: 404, headers: CORS, body: '404: Not Found' });
    if (privado && auth !== 'Bearer segredo') return json(404, { message: 'Not Found' });
    // raw: /dono/repo/<ref>/<arquivo>. A branch do teste tem barra no nome (feat/nova), então ocupa dois pedaços do caminho.
    const semRepo = u.pathname.split('/').slice(3).join('/');
    const arquivo = u.host === 'raw.githubusercontent.com' ? (semRepo.startsWith('feat/nova/') ? semRepo.slice('feat/nova/'.length) : semRepo.split('/').slice(1).join('/')) : u.pathname.split('/contents/')[1];
    if (arquivo) {
      const c = repo[decodeURIComponent(arquivo)];
      if (falhaUma && decodeURIComponent(arquivo) === falhaUma && !falhou.has(arquivo)) { falhou.add(arquivo); return route.fulfill({ status: 429, headers: CORS, body: 'slow down' }); }
      return c == null ? route.fulfill({ status: 404, headers: CORS, body: 'x' }) : route.fulfill({ status: 200, headers: CORS, contentType: 'text/plain', body: c });
    }
    if (u.pathname === R) return json(200, { default_branch: 'main', private: privado });
    if (['main', 'feat%2Fnova', 'feat/nova', 'abc123'].some(r => u.pathname === R + '/git/trees/' + r)) return json(200, { tree, truncated: false });
    if (u.pathname === R + '/git/matching-refs/heads/feat') return json(200, [{ ref: 'refs/heads/feat/nova' }, { ref: 'refs/heads/feat/outra' }]);
    if (u.pathname.startsWith(R + '/git/matching-refs/')) return json(200, []);
    if (u.pathname === R + '/pulls/7') return json(200, { number: 7, head: { sha: 'abc123', ref: 'feat/nova' } });
    if (u.pathname.startsWith(R + '/git/trees/')) return json(404, { message: 'Not Found' });
    return json(404, { message: 'Not Found' });
  });
  return chamadas;
}
