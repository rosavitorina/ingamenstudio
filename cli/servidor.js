import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import http from 'node:http';
import { spawn, execFile } from 'node:child_process';

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.webp': 'image/webp', '.gif': 'image/gif', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2', '.xml': 'application/xml', '.txt': 'text/plain' };

const portaLivre = () => new Promise((ok, falha) => {
  const s = net.createServer().once('error', falha).listen(0, '127.0.0.1', () => { const { port } = s.address(); s.close(() => ok(port)); });
});

function estatico(raiz) {
  const base = path.resolve(raiz);
  const srv = http.createServer((req, res) => {
    let rel;
    try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.statusCode = 400; return res.end(); }
    let arq = path.join(base, rel);
    if (arq !== base && !arq.startsWith(base + path.sep)) { res.statusCode = 403; return res.end(); }
    if (fs.existsSync(arq) && fs.statSync(arq).isDirectory()) arq = path.join(arq, 'index.html');
    if (!fs.existsSync(arq)) { res.statusCode = 404; return res.end('não encontrado'); }
    res.setHeader('content-type', TIPOS[path.extname(arq).toLowerCase()] || 'application/octet-stream');
    fs.createReadStream(arq).pipe(res);
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({
    url: `http://127.0.0.1:${srv.address().port}/`,
    parar: () => new Promise(f => { srv.closeAllConnections?.(); srv.close(() => f()); }),
  })));
}

const matar = proc => new Promise(ok => {
  if (!proc.pid || proc.exitCode !== null) return ok();
  if (process.platform === 'win32') execFile('taskkill', ['/PID', String(proc.pid), '/T', '/F'], { windowsHide: true }, () => ok());
  else { try { process.kill(-proc.pid, 'SIGKILL'); } catch {} ok(); }
});

async function responde(url) { try { await fetch(url, { signal: AbortSignal.timeout(1500) }); return true; } catch { return false; } }

export async function subirApp(dir, { timeoutMs = 60000 } = {}) {
  const pkgPath = path.join(dir, 'package.json');
  if (fs.existsSync(pkgPath)) {
    const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
    const script = ['dev', 'start'].find(s => pkg.scripts?.[s]);
    if (script) return subirComNpm(dir, pkg, script, timeoutMs);
  }
  for (const sub of ['', 'dist', 'build', 'public']) {
    if (fs.existsSync(path.join(dir, sub, 'index.html'))) return estatico(path.join(dir, sub));
  }
  throw new Error(`Não sei subir esta pasta: sem script "dev"/"start" no package.json e sem index.html (${dir}).`);
}

async function subirComNpm(dir, pkg, script, timeoutMs) {
  const temDeps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).length > 0;
  if (temDeps && !fs.existsSync(path.join(dir, 'node_modules'))) {
    const inst = spawn('npm', ['install'], { cwd: dir, shell: true, stdio: 'ignore', windowsHide: true });
    let prazo;
    await new Promise((ok, falha) => {
      prazo = setTimeout(() => falha(new Error(`npm install não terminou em ${Math.round(timeoutMs / 1000)} s.`)), timeoutMs);
      inst.on('error', falha).on('exit', c => c === 0 ? ok() : falha(new Error('npm install falhou')));
    }).catch(async e => { await matar(inst); throw e; }).finally(() => clearTimeout(prazo));
  }
  const porta = await portaLivre();
  const extra = /vite|next|astro|webpack|parcel/.test(pkg.scripts[script]) ? ['--', '--port', String(porta)] : [];
  const proc = spawn('npm', ['run', script, ...extra], { cwd: dir, shell: true, stdio: 'ignore', windowsHide: true,
    detached: process.platform !== 'win32', env: { ...process.env, PORT: String(porta), BROWSER: 'none' } });
  let saiu = false; proc.on('exit', () => { saiu = true; });
  const limite = Date.now() + timeoutMs;
  while (Date.now() < limite) {
    if (saiu) throw new Error(`O app terminou antes de responder (npm run ${script}).`);
    for (const host of ['127.0.0.1', '[::1]', 'localhost']) { // o app pode escutar só em IPv6/localhost
      const url = `http://${host}:${porta}/`;
      if (await responde(url)) return { url, parar: () => matar(proc) };
    }
    await new Promise(r => setTimeout(r, 250));
  }
  await matar(proc);
  throw new Error(`O app não respondeu em ${Math.round(timeoutMs / 1000)} s (npm run ${script}, porta ${porta}).`);
}
