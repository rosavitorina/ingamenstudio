// Projeto de exemplo do vídeo "Navegar e capturar": cada ingrediente só existe depois do clique.
const dentro = document.getElementById('dentro'), total = document.getElementById('total');
const LUGAR = { ovo: [[150, 190]], naruto: [[340, 160]], nori: [[430, 270]], cebolinha: [[250, 420], [320, 380], [220, 480], [350, 470], [300, 520]] };
for (let i = 0; i < 7; i++) {
  const f = document.createElement('div'); f.className = 'fio';
  f.style.cssText = `left:${150 + (i % 3) * 22}px;top:${170 + i * 46}px;width:${340 - (i % 3) * 44}px`; dentro.append(f);
}
let n = 0;
document.querySelectorAll('[data-poe]').forEach(b => b.addEventListener('click', () => {
  if (b.classList.contains('foi')) return;
  b.classList.add('foi'); n++;
  for (const [x, y] of LUGAR[b.dataset.poe]) {
    const d = document.createElement('div'); d.className = 'ing ' + b.dataset.poe; d.style.left = x + 'px'; d.style.top = y + 'px'; d.append(document.createElement('i')); dentro.append(d);
  }
  total.textContent = n === 1 ? '1 ingrediente' : n + ' ingredientes';
}));
