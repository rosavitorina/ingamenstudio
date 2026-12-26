/* =====================================================================
   UTILITÁRIOS
   ===================================================================== */
const $ = s => document.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const clone = o => JSON.parse(JSON.stringify(o));
// JSON de fora pode trazer "__proto__" como chave: um Object.assign a transformaria em valores herdados, que a limpeza
// (Object.keys) não vê. Tira em todos os níveis, antes de tudo.
function semProto(o){
  if (o && typeof o === 'object') { if (Object.hasOwn(o, '__proto__')) delete o['__proto__']; Object.values(o).forEach(semProto); }
  return o;
}
// Tamanho de tela aceito de fora: sem isso um valor inválido vira null ao salvar, e o projeto inteiro não abre mais
const tamanhoOk = (w, h) => +w > 0 && +h > 0 && +w <= 20000 && +h <= 100000;
/* O que vem de fora (captura, projeto .json) só entra no Studio se passar por estas regras: id e kind são postos crus
   no HTML do editor, e uma folha de estilo de qualquer servidor conseguiria ler o que está na tela. */
const KINDS = new Set(['text', 'input', 'shape', 'icon', 'image', 'svg', 'box', 'progress', 'merge']);
const idSeguro = id => typeof id === 'string' && /^[\w-]{1,40}$/.test(id);
// tags que o elemento pode ter no HTML exportado (as que o Studio e a captura usam); o resto vira div
const TAGS_OK = new Set(['div', 'span', 'p', 'a', 'button', 'label', 'li', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'strong',
  'em', 'small', 'td', 'th', 'header', 'footer', 'nav', 'section', 'article', 'aside', 'main', 'figure', 'figcaption', 'hr']);
// ( e [ sem fechar engolem o resto do style="" (o CSS fecha sozinho no fim) e anulariam o que vem depois
function balanceado(v){
  let n = 0, aspa = '';
  for (const c of String(v)) {
    if (aspa) { if (c === aspa) aspa = ''; continue; }
    if (c === '"' || c === "'") aspa = c; else if (c === '(' || c === '[') n++; else if (c === ')' || c === ']') { if (--n < 0) return false; }
  }
  return n === 0 && !aspa;
}
const fonteConfiavel = h => typeof h === 'string' && /^https:\/\/(fonts\.googleapis\.com|fonts\.bunny\.net|use\.typekit\.net|api\.fontshare\.com)\//.test(h);
const R = n => Math.round(n * 100) / 100;
const slug = s => (String(s).normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'') || 'el');
const hexA = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n>>16&255}, ${n>>8&255}, ${n&255}, ${a})`; };
function toast(msg){ const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); }
function download(name, text, type='text/plain'){ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type})); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }
function setPath(o, path, v){ const k = path.split('.'); let x = o; for (let i = 0; i < k.length - 1; i++) x = x[k[i]] ??= {}; x[k.at(-1)] = v; }
function getPath(o, path){ return path.split('.').reduce((x, k) => x?.[k], o); }
