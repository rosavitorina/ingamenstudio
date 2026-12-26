const norm = s => String(s).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim().toLowerCase();

// Textos que aparecem na página renderizada mas não estão no código: são montados por JavaScript,
// por isso a troca automática não os alcança. Devolve a lista para a ferramenta avisar.
export function textosDinamicos(itens, captura) {
  const fonte = itens.map(i => norm(i.original));
  const achados = new Set();
  for (const e of captura.screen.els) {
    const t = e.p?.text;
    if (!t || !/\p{L}/u.test(t)) continue;
    const n = norm(t);
    if (!n || fonte.some(f => f.includes(n) || n.includes(f))) continue;
    achados.add(t.replace(/\s+/g, ' ').trim());
  }
  return [...achados];
}
