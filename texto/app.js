/* Modo Textos do Ingamen Studio: reescrever os textos de um site, original ao lado do novo. */
(() => {
  const $ = s => document.querySelector(s);
  const CHAVE = 'importella-textos:v1';
  let proj = null, idioma = 'pt';
  const NOMES = { pt: 'Português', en: 'Inglês' };
  const nomeIdioma = l => NOMES[l] || l;
  const TIPOS = { h1: 'título', h2: 'subtítulo', h3: 'subtítulo', p: 'texto', button: 'botão', a: 'link', campo: 'campo' };
  const soTexto = s => new DOMParser().parseFromString(String(s), 'text/html').body.textContent;
  // Só os itens "misto" trazem marcação HTML no original; os outros são texto puro (um "<Enter>" é texto).
  const limpo = i => (i.misto ? soTexto(i.original) : String(i.original)).trim().normalize('NFC');
  // Avulso: sem nenhuma letra (só números, símbolos ou pontuação) ou de um caractere só.
  const ehAvulso = t => !/\p{L}/u.test(t) || [...t].length <= 1;
  const reescrito = (i, l) => { const t = (i.traducoes[l] || '').trim(); return t !== '' && t !== i.original; };

  function salvarLocal() { try { localStorage.setItem(CHAVE, JSON.stringify(proj)); } catch { /* armazenamento cheio: o botão Salvar continua valendo */ } }

  function carregar(p) {
    if (!p || !Array.isArray(p.itens) || !Array.isArray(p.idiomas) || !p.idiomas.length) throw new Error('Arquivo inválido');
    proj = p; if (!p.idiomas.includes(idioma)) idioma = p.idiomas[0];
    $('#aplicar').hidden = p.fonte !== 'estudio';
    montarAbas(); desenhar();
  }

  function montarAbas() {
    $('#abas').innerHTML = '';
    for (const l of proj.idiomas) {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = nomeIdioma(l); b.dataset.lang = l;
      b.setAttribute('aria-pressed', String(l === idioma));
      b.onclick = () => { idioma = l; montarAbas(); desenhar(); };
      $('#abas').append(b);
    }
  }

  function progresso() {
    const total = proj.itens.length, feitos = proj.itens.filter(i => reescrito(i, idioma)).length, rev = proj.itens.filter(i => i.revisado).length;
    $('#progresso').textContent = `${feitos} de ${total} reescritos (${nomeIdioma(idioma)})`;
    $('#barra').style.width = total ? (feitos / total * 100) + '%' : '0';
    $('#revisados').textContent = `${rev} revisado${rev === 1 ? '' : 's'}`;
  }

  function previa(i) {
    const el = document.createElement('div'), novo = (i.traducoes[idioma] || '').trim();
    el.className = 'previa ' + i.tipo + (novo ? '' : ' vazia');
    el.textContent = novo ? soTexto(novo) : 'sem texto novo ainda';
    return el;
  }

  function linha(i, origem) {
    const li = document.createElement('div'); li.className = 'linha' + (i.revisado ? ' revisada' : ''); li.dataset.id = i.id;
    const tipo = document.createElement('span'); tipo.className = 'tipo'; tipo.textContent = TIPOS[i.tipo] || i.tipo;
    const orig = document.createElement('div'); orig.className = 'orig'; orig.textContent = i.original;
    if (origem) { const lado = document.createElement('div'); lado.className = 'lado'; const o = document.createElement('span'); o.className = 'origem'; o.textContent = origem; lado.append(tipo, o); li.append(lado, orig); }
    else li.append(tipo, orig);
    for (const l of proj.idiomas) {
      const ta = document.createElement('textarea'); ta.dataset.lang = l; ta.value = i.traducoes[l] || ''; ta.placeholder = nomeIdioma(l);
      ta.setAttribute('aria-label', `${nomeIdioma(l)}: ${i.original.slice(0, 40)}`);
      if (l === idioma) ta.classList.add('ativa');
      ta.oninput = () => { i.traducoes[l] = ta.value; salvarLocal(); progresso(); if (l === idioma) li.querySelector('.previa').replaceWith(previa(i)); };
      li.append(ta);
    }
    li.append(previa(i));
    const rev = document.createElement('label'); rev.className = 'revisar';
    const cb = document.createElement('input'); cb.type = 'checkbox'; cb.className = 'rev'; cb.checked = !!i.revisado;
    cb.onchange = () => { i.revisado = cb.checked; li.classList.toggle('revisada', cb.checked); salvarLocal(); progresso(); };
    rev.append(cb, 'revisado'); li.append(rev);
    return li;
  }

  function desenhar() {
    const main = $('#conteudo'); main.innerHTML = '';
    if (!proj) return;
    const avisos = [...(proj.avisos || [])];
    if (avisos.length) { const ul = document.createElement('ul'); ul.className = 'avisos'; avisos.forEach(a => { const li = document.createElement('li'); li.textContent = a; ul.append(li); }); main.append(ul); }
    const q = $('#busca').value.trim().toLowerCase(), filtro = $('#filtro').value;
    const medida = new Map(proj.itens.map(i => { const t = limpo(i); return [i, { tam: t.length, avulso: ehAvulso(t) }]; }));
    const avulso = i => medida.get(i).avulso;
    const lista = proj.itens.filter(i => (filtro !== 'pendentes' || !reescrito(i, idioma)) && (filtro !== 'avulsos' || avulso(i))
      && (!q || (i.original + ' ' + Object.values(i.traducoes).join(' ')).toLowerCase().includes(q)));
    progresso();
    if (!lista.length) { const v = document.createElement('div'); v.className = 'vazio'; v.textContent = proj.itens.length ? 'Nenhum texto com esse filtro.' : 'Nenhum texto neste projeto.'; main.append(v); return; }
    const porTamanho = filtro === 'maiores' || filtro === 'menores';
    const frases = lista.filter(i => !avulso(i)), soltos = lista.filter(avulso);
    const cab = document.createElement('div'); cab.className = 'cab';
    [porTamanho || soltos.length ? 'Tipo · origem' : 'Tipo', 'Original', ...proj.idiomas.map(nomeIdioma), `Prévia (${nomeIdioma(idioma)})`, ''].forEach(t => { const s = document.createElement('span'); s.textContent = t; cab.append(s); });
    main.append(cab);
    const origem = i => i.arquivo + (i.secao ? ` · ${i.secao}` : '');
    if (porTamanho) {   // por tamanho: sem cabeçalhos, cada texto diz de onde veio (sort é estável: no empate, a ordem da referência)
      const sinal = filtro === 'maiores' ? -1 : 1;
      [...frases].sort((a, b) => sinal * (medida.get(a).tam - medida.get(b).tam)).forEach(i => main.append(linha(i, origem(i))));
    } else {
      let arq = null, sec = null;
      for (const i of frases) {
        if (i.arquivo !== arq) { arq = i.arquivo; sec = null; const h = document.createElement('h2'); h.className = 'arquivo'; h.textContent = arq; main.append(h); }
        if (i.secao && i.secao !== sec) { sec = i.secao; const h = document.createElement('h3'); h.className = 'secao'; h.textContent = sec; main.append(h); }
        main.append(linha(i));
      }
    }
    if (soltos.length) {   // avulsos sempre no fim, em qualquer ordem
      const h = document.createElement('h2'); h.className = 'arquivo avulsos'; h.textContent = 'Avulsos: números e símbolos'; main.append(h);
      soltos.forEach(i => main.append(linha(i, origem(i))));
    }
  }

  $('#arquivo').onchange = async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { carregar(JSON.parse(await f.text())); salvarLocal(); }
    catch { $('#conteudo').innerHTML = '<div class="vazio">Esse arquivo não parece um textos.json do Ingamen Studio.</div>'; }
  };
  $('#salvar').onclick = () => {
    if (!proj) return;
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(proj, null, 1)], { type: 'application/json' }));
    a.download = 'textos.json'; document.body.append(a); a.click(); a.remove();
  };
  $('#busca').oninput = $('#filtro').onchange = () => desenhar();

  try { const guardado = JSON.parse(localStorage.getItem(CHAVE) || 'null'); if (guardado) carregar(guardado); } catch { /* sem estado anterior */ }

  /* ---------- Aberta pelo botão Textos do estúdio: recebe os textos das telas e devolve os reescritos ---------- */
  const estudio = window.opener && !window.opener.closed ? window.opener : null;
  const status = t => { $('#status').textContent = t; };
  // o que já foi escrito para os mesmos elementos (com o mesmo original) continua lá
  function mesclar(novo, velho) {
    if (velho?.fonte !== 'estudio' || velho.projeto !== novo.projeto) return novo;
    const antes = new Map(velho.itens.map(i => [i.id, i]));
    for (const i of novo.itens) { const v = antes.get(i.id); if (v && v.original === i.original) { i.traducoes = { ...i.traducoes, ...v.traducoes }; i.revisado = !!v.revisado; } }
    return novo;
  }
  window.addEventListener('message', e => {
    if (!estudio || e.source !== estudio) return;
    const m = e.data || {};
    if (m.tipo === 'textos:projeto' && m.proj) {
      try { carregar(mesclar(m.proj, proj)); salvarLocal(); } catch { return status('Não consegui ler os textos do estúdio.'); }
      const telas = new Set(m.proj.itens.map(i => i.tela)).size;
      status(m.proj.itens.length ? `${m.proj.itens.length} textos de ${telas} tela(s) do estúdio` : 'As telas do estúdio ainda não têm textos.');
    }
    if (m.tipo === 'textos:aplicado') status(`${m.trocados} texto(s) trocado(s) no estúdio` + (m.sumiram ? `; ${m.sumiram} não existem mais lá` : ''));
  });
  $('#aplicar').onclick = () => {
    if (!proj) return;
    if (!estudio || estudio.closed) return status('O estúdio não está aberto: abra esta página pelo botão Textos do estúdio.');
    estudio.postMessage({ tipo: 'textos:aplicar', idioma, itens: proj.itens }, '*');
  };
  if (estudio) estudio.postMessage({ tipo: 'textos:pronto' }, '*');
})();

// "Abrir textos.json" é um rótulo de um campo escondido: Enter/Espaço no rótulo abre o seletor (acesso por teclado)
document.querySelector('label.botao[for=arquivo]')?.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); document.getElementById('arquivo').click(); }
});
