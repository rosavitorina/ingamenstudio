// Aplica o tema salvo antes de desenhar a página (sem piscar o tema padrão). Fica em arquivo, e não inline, por causa da
// CSP do index.html, que só deixa rodar script do próprio site.
try { var t = localStorage.getItem('importella:tema'); if (t && t !== 'rosa') document.documentElement.dataset.tema = t; } catch (e) {}
