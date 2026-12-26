// Faz o papel do Studio nos testes da Tarefa 4.1: embute a caixa (outro site), manda "carregar" e guarda o que volta.
const q = new URLSearchParams(location.search), caixa = q.get('caixa'), origem = new URL(caixa).origin;
window.recebidas = [];
const f = document.createElement('iframe');
f.style.cssText = 'width:600px;height:400px';
addEventListener('message', e => { if (e.source === f.contentWindow && e.origin === origem) window.recebidas.push(e.data.de === 'projeto' ? e.data.m : e.data); });
f.addEventListener('load', async () => {
  const html = (await (await fetch(q.get('pagina'))).text()).replaceAll('__FORA__', q.get('fora') || '');
  f.contentWindow.postMessage({ tipo: 'carregar', html }, origem);
}, { once: true });
f.src = caixa;
document.body.append(f);
