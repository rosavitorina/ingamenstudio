/* Tema da interface: Rosa clássico (padrão), Preto e cinza, Verde militar, Bordô.
   As cores ficam no estilo.css (html[data-tema]); aqui só troca o atributo e lembra a escolha.
   O <head> do index.html aplica o tema salvo antes de desenhar, para não piscar o rosa. */
const TEMA_KEY = 'importella:tema';
const TEMAS = [
  {id: 'rosa', nome: 'Rosa clássico', cores: ['#fdebf0', '#f7c6d3', '#741b2f']},
  {id: 'grafite', nome: 'Preto e cinza', cores: ['#2a2729', '#1c1a1b', '#e8799a']},
  {id: 'verde', nome: 'Verde militar', cores: ['#4b5647', '#2c332a', '#741b2f']},
  {id: 'bordo', nome: 'Bordô', cores: ['#741b2f', '#2a0a12', '#f7c6d3']},
];
const temaAtual = () => document.documentElement.dataset.tema || 'rosa';
function trocarTema(id){
  if (!TEMAS.some(t => t.id === id)) id = 'rosa';
  if (id === 'rosa') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = id;
  try { id === 'rosa' ? localStorage.removeItem(TEMA_KEY) : localStorage.setItem(TEMA_KEY, id); } catch {}
  document.querySelectorAll('#mbox [data-tema]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.tema === id)));
}
function showTema(){
  const a = temaAtual();
  $('#mbox').innerHTML = `<div class="mtopo"><b id="temaTit">Tema</b><button data-act="close">Fechar</button></div>
    <p class="hint">A escolha fica salva neste navegador. Muda só a interface: as telas do projeto e o código exportado continuam iguais.</p>
    <div class="escolhas temas" role="group" aria-labelledby="temaTit">${TEMAS.map(t => `
      <button class="escolha tema" data-act="tematroca" data-tema="${t.id}" aria-pressed="${t.id === a}">
        <i class="amostra" aria-hidden="true" style="background:linear-gradient(90deg,${t.cores[0]},${t.cores[1]} 70%);--ponto:${t.cores[2]}"></i><b>${t.nome}</b></button>`).join('')}
    </div>`;
  $('#modal').classList.add('on');
}
