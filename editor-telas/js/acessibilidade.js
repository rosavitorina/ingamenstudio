/* Acessibilidade de teclado das janelas (#modal): foco vai para dentro ao abrir, Tab fica preso na janela,
   Esc fecha e o foco volta ao botão que abriu. Observa a classe "on", então vale para todas as janelas. */
(() => {
  const modal = document.getElementById('modal'), caixa = document.getElementById('mbox');
  let origem = null;
  const focaveis = () => [...caixa.querySelectorAll('button,[href],input:not([type=hidden]),select,textarea,[tabindex]:not([tabindex="-1"])')].filter(n => !n.disabled && n.offsetParent !== null);
  const focarDentro = () => {
    // [data-foco]: janela de instruções começa pelo título, não por um campo lá embaixo
    const t = caixa.querySelector('[data-foco]') || [...caixa.querySelectorAll('input:not([type=checkbox]),textarea')].find(n => n.offsetParent !== null) || focaveis()[0];
    (t || caixa).focus?.({preventScroll: true});
  };
  new MutationObserver(() => {
    if (modal.classList.contains('on')) { if (!origem) origem = document.activeElement; focarDentro(); }
    else if (origem) { origem.focus?.({preventScroll: true}); origem = null; }
  }).observe(modal, {attributes: true, attributeFilter: ['class']});
  // janela que troca de conteúdo sem fechar (ex.: Importar → Do GitHub): o foco vai para o conteúdo novo, e o nome da
  // janela para o leitor de tela passa a ser o título dela (antes era sempre "Janela")
  new MutationObserver(() => {
    const t = caixa.querySelector('.mtopo > b'); caixa.setAttribute('aria-label', t ? t.textContent.trim() : 'Janela');
    if (modal.classList.contains('on') && !caixa.contains(document.activeElement)) focarDentro();
  }).observe(caixa, {childList: true});
  caixa.tabIndex = -1;
  addEventListener('keydown', e => {
    if (!modal.classList.contains('on')) return;
    if (e.key === 'Escape') { e.preventDefault(); modal.classList.remove('on'); return; }
    if (e.key !== 'Tab') return;
    const f = focaveis(); if (!f.length) { e.preventDefault(); return; }
    const a = f[0], z = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === a || document.activeElement === caixa)) { e.preventDefault(); z.focus(); }
    else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
  });
})();
