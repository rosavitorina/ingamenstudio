/* =====================================================================
   CELULAR E TABLET: em tela estreita (até 860px, ver estilo.css) a área de desenho ocupa a tela
   e Ferramentas / Inspetor viram gavetas que sobem da barra de baixo. No computador nada muda.
   ===================================================================== */
const telaEstreita = matchMedia('(max-width: 860px)');
function abrirGaveta(lado){   // lado: 'left', 'right' ou '' (fecha)
  if (lado) document.body.dataset.gaveta = lado; else delete document.body.dataset.gaveta;
  document.querySelectorAll('[data-abre]').forEach(b => b.setAttribute('aria-expanded', String(b.dataset.abre === lado)));
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-abre]');
  if (b) return abrirGaveta(document.body.dataset.gaveta === b.dataset.abre ? '' : b.dataset.abre);
  // pôs um elemento na tela pela paleta: fecha a gaveta para ver onde ele entrou
  if (telaEstreita.matches && e.target.closest('#left .tile') && !e.target.closest('[data-minhadel],[data-repoimgdel]')) abrirGaveta('');
});
addEventListener('keydown', e => { if (e.key === 'Escape' && document.body.dataset.gaveta && !$('#modal').classList.contains('on') && !e.defaultPrevented) abrirGaveta(''); });   // Esc que a prévia já usou não fecha a gaveta
telaEstreita.addEventListener('change', () => { abrirGaveta(''); fitZoom(); });
// girou o celular (retrato/paisagem): a tela volta a caber
addEventListener('orientationchange', () => setTimeout(fitZoom, 250));

/* Altura da gaveta: começa em 1/3 da tela; a alça no topo ajusta (arrastar ou setas) e o valor fica salvo neste aparelho */
const ALTURA_KEY = 'importella:gaveta-h', BARRA_PX = () => parseFloat(getComputedStyle(document.documentElement).fontSize) * 3.5;
function alturaGaveta(px){   // px: altura desejada; limita entre 120px e 85% da tela
  const max = innerHeight * 0.85 - BARRA_PX(), h = Math.round(Math.max(120, Math.min(max, px)));
  document.documentElement.style.setProperty('--gaveta-h', h + 'px'); return h;
}
try { const salva = parseFloat(localStorage.getItem(ALTURA_KEY)); if (salva > 0) alturaGaveta(salva); } catch {}
const guardaAltura = h => { try { localStorage.setItem(ALTURA_KEY, String(h)); } catch {} };
(() => {
  const alca = $('#alca'); let ativo = false;
  alca.addEventListener('pointerdown', e => { ativo = true; alca.setPointerCapture(e.pointerId); e.preventDefault(); });
  alca.addEventListener('pointermove', e => { if (ativo) alturaGaveta(innerHeight - BARRA_PX() - e.clientY + 8); });
  const solta = () => { if (!ativo) return; ativo = false; guardaAltura(parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gaveta-h')) || 0); };
  alca.addEventListener('pointerup', solta); alca.addEventListener('pointercancel', solta);
  alca.addEventListener('keydown', e => {
    const d = { ArrowUp: 40, ArrowDown: -40 }[e.key]; if (!d) return; e.preventDefault();
    const atual = (document.body.dataset.gaveta ? ($('#left').offsetHeight || $('#right').offsetHeight) : 0) || innerHeight / 3;
    guardaAltura(alturaGaveta(atual + d));
  });
  alca.addEventListener('dblclick', () => { document.documentElement.style.removeProperty('--gaveta-h'); try { localStorage.removeItem(ALTURA_KEY); } catch {} });
})();
