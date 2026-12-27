/* Importar por link: o servidor do site abre a página num navegador do Cloudflare, roda a mesma
   captura do favorito e devolve a tela. É a única função do Studio que precisa de servidor. */
const LINK = {
  // aberto como arquivo (file://) não há servidor ao lado, e o do site só atende o próprio site
  api: location.protocol === 'file:' ? '' : new URL('../api/importar', location.href).href,
  semServidor: 'Importar por link só funciona no site publicado, não com o arquivo aberto direto do computador.',
  tentativas: 3, ocupado: false, msgs: 0,
};
const linkSt = t => { LINK.msgs++; const e = $('#linkResto'); if (e) e.textContent = t; };
const linkFrase = n => n === 1 ? '1 importação restante hoje' : `${n} importações restantes hoje`;
const linkDormir = ms => new Promise(r => setTimeout(r, ms));

async function linkRestantes(){
  const b = $('#linkBtn'); if (b) b.disabled = LINK.ocupado;   // janela reaberta no meio de uma importação
  if (!LINK.api) return linkSt(LINK.semServidor);
  if (!navigator.onLine) return linkSt('Importar por link precisa de internet.');
  // a contagem chega depois: se nesse meio tempo outra mensagem apareceu (erro de uma importação em andamento), ela fica
  const antes = LINK.msgs;
  try { const d = await (await fetch(LINK.api)).json(); if (typeof d.restantes === 'number' && LINK.msgs === antes) linkSt(linkFrase(d.restantes)); }
  catch { if (LINK.msgs === antes) linkSt(''); }
}

async function linkImportar(){
  if (LINK.ocupado) return;
  const campo = $('#linkUrl'), bruto = campo.value.trim();
  const url = /^https?:\/\//i.test(bruto) ? bruto : bruto && !/\s/.test(bruto) && bruto.includes('.') ? 'https://' + bruto : '';
  campo.setAttribute('aria-invalid', url ? 'false' : 'true');
  if (!url) return linkSt('Cole o link completo da página, por exemplo https://site.com/pagina.');
  if (!LINK.api) return linkSt(LINK.semServidor);
  if (!navigator.onLine) return linkSt('Importar por link precisa de internet.');
  const largura = +$('#linkLarg').value, botao = $('#linkBtn');
  LINK.ocupado = true; botao.disabled = true;
  try {
    for (let vez = 1; ; vez++) {
      linkSt('Abrindo a página… pode levar alguns segundos.');
      let r, d;
      try { r = await fetch(LINK.api, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url, largura }) }); }
      catch { return linkSt('Não deu para falar com o servidor. Confira a internet e tente de novo.'); }
      try { d = await r.json(); } catch { return linkSt('O servidor não conseguiu terminar essa página. Tente de novo ou use Importar → Navegar e capturar.'); }
      const resto = typeof d.restantes === 'number' ? ' ' + linkFrase(d.restantes) + '.' : '';
      if (r.ok && d.captura && d.captura.editorTelasCaptura) { importCapture(d.captura); linkSt(''); return; }
      if (d.erro === 'fila' && vez < LINK.tentativas) {
        for (let s = Math.min(60, d.espera || 20); s > 0; s--) { linkSt(`Na fila: outra importação está em andamento. Tentando de novo em ${s} s…`); await linkDormir(LINK.passo || 1000); if (!$('#linkResto')) return; }
        continue;
      }
      return linkSt(({
        limite: 'Você já usou as 10 importações de hoje. O limite volta amanhã; Navegar e capturar e Do GitHub continuam liberados.',
        cota: 'O limite diário do servidor acabou. Volta amanhã; Navegar e capturar e Do GitHub continuam liberados.',
        fila: 'O servidor está ocupado. Tente de novo em um minuto.' + resto,
        link: 'Esse link não pode ser aberto. Use o endereço público da página, começando com https://.' + resto,
        pagina: 'A página não abriu. Confira o link; páginas com login ou muito lentas não funcionam.' + resto,
        grande: 'A página é grande demais para importar por link. Tente por Importar → Navegar e capturar.' + resto,
      })[d.erro] || 'Não deu certo desta vez. Tente de novo.' + resto);
    }
  } finally { LINK.ocupado = false; const b = $('#linkBtn'); if (b) b.disabled = false; }
}
