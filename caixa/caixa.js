// A caixa roda o projeto num iframe interno com sandbox, num site diferente do Studio: assim um laço infinito trava
// só ela e o código do projeto não alcança os dados do Studio (docs/LIMITES.md, "Prévia interativa").
// Ela só carrega, repassa e avisa quando o projeto navega sozinho; quem decide é o Studio (editor-telas/js/interativo.js).
const ORIGENS = ['https://ingamenstudio.com.br'];
const aceita = o => ORIGENS.includes(o) || (location.hostname === 'localhost' && /^http:\/\/127\.0\.0\.1:\d+$/.test(o));
let interno = null, origemDoStudio = null, nonce = null;

addEventListener('message', e => {
  // O que o projeto manda vai num envelope: ele não consegue se passar pela caixa (um "fora" falso).
  if (interno && e.source === interno.contentWindow) { const m = filtrar(e.data); if (m) parent.postMessage({ de: 'projeto', m }, origemDoStudio); return; }
  if (e.source !== parent || !aceita(e.origin)) return;
  const m = e.data;
  if (m?.tipo === 'carregar' && typeof m.html === 'string') { origemDoStudio = e.origin; montar(m.html, m.ancora); }
  // '*': o iframe interno tem origem opaca, não há outro alvo possível; vai só o pedido, nenhum dado do Studio
  else if (m?.tipo === 'capturar' && interno) { nonce = m.nonce; interno.contentWindow.postMessage({ tipo: 'capturar', nonce }, '*'); }
  else if (m?.tipo === 'ancora' && interno) interno.contentWindow.postMessage({ tipo: 'ancora', ancora: String(m.ancora) }, '*');
});

// Só o que o Studio espera, no tamanho que ele aceita e sem enxurrada: um projeto que manda mensagem sem parar, ou de
// dezenas de MB, prende a caixa, não o Studio.
const MAX = 8 * 1024 * 1024, ultima = {};
function filtrar(m) {
  if (m?.tipo === 'captura') {
    if (!nonce || m.nonce !== nonce) return null;
    nonce = null;   // uma resposta por pedido
    const json = typeof m.json === 'string' ? m.json : null;
    return json && json.length > MAX ? { tipo: 'captura', nonce: m.nonce, grande: true } : { tipo: 'captura', nonce: m.nonce, json };
  }
  if (!['vivo', 'navegar', 'bloqueado'].includes(m?.tipo) || performance.now() - (ultima[m.tipo] ?? -1000) < 250) return null;
  ultima[m.tipo] = performance.now();
  return { tipo: m.tipo, href: String(typeof m.href === 'string' ? m.href : '').slice(0, 2048), formulario: m.formulario === true };
}

function montar(html, ancora) {
  nonce = null;
  if (interno) interno.remove();
  const f = interno = document.createElement('iframe');
  f.title = 'Projeto';
  // allow-forms: sem ele o navegador nem dispara o submit, e um formulário tratado por JS não funciona. O envio de
  // verdade continua barrado pelo form-action 'none' da página montada e pelo frame-src 'none' desta.
  f.sandbox = 'allow-scripts allow-forms';
  // Um load que a caixa não pediu é o projeto navegando sozinho (location.href, reload): o Studio fecha a caixa.
  let pedido = true;
  f.addEventListener('load', () => { if (pedido) { pedido = false; if (typeof ancora === 'string') f.contentWindow.postMessage({ tipo: 'ancora', ancora }, '*'); } else if (f === interno) parent.postMessage({ de: 'caixa', tipo: 'fora' }, origemDoStudio); });
  f.srcdoc = html;
  document.body.append(f);
}
