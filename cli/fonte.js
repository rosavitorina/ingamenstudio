import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';

const ehLink = s => /^(https?:\/\/|git@|ssh:\/\/)/i.test(s);

const execPadrao = args => new Promise((ok, falha) => {
  execFile(args[0], args.slice(1), { windowsHide: true }, (erro, _o, stderr) =>
    erro ? falha(new Error(`${args.join(' ')} falhou: ${String(stderr).trim() || erro.message}`)) : ok());
});

// Devolve {dir, remoto}. Link remoto só com confio: clonar e rodar código alheio é risco da pessoa.
export async function resolverFonte(arg, { confio = false } = {}, { exec = execPadrao } = {}) {
  if (ehLink(arg)) {
    if (!confio) throw new Error('Link remoto: rodar código de outra pessoa executa os scripts dela na sua máquina. Se confia no repositório, rode de novo com --confio.');
    const dir = path.join(os.tmpdir(), 'importella-' + crypto.createHash('sha1').update(arg).digest('hex').slice(0, 10));
    fs.rmSync(dir, { recursive: true, force: true });
    try { await exec(['git', 'clone', '--depth=1', arg, dir]); }
    catch (e) { throw new Error(e.message.split(arg).join(arg.replace(/\/\/[^/@]*@/, '//'))); }
    return { dir, remoto: true };
  }
  const dir = path.resolve(arg);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) throw new Error(`Pasta não encontrada: não encontrei "${arg}".`);
  return { dir, remoto: false };
}
