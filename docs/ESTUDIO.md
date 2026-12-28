# Estúdio: estado e lacunas

Verificado por testes automáticos (`test/estudio-*.test.js`): todo controle do inspetor altera o canvas ou o HTML exportado; o HTML exportado é visualmente idêntico ao canvas (0% de pixels diferentes em todos os componentes e templates); salvar/abrir, protótipo entre telas e casos de borda.

Código: `editor-telas/index.html` + `estilo.css` + `js/` (22 módulos, scripts clássicos para abrir direto por `file://`).

## Recursos além do básico
- **HTML exportado**: a tela ocupa a largura da janela, sem passar do tamanho real, e rola quando é mais alta; a que cabe inteira fica no centro. Ir para outra tela volta ao topo.
- **Agrupar** (Ctrl+G / Ctrl+Shift+G): elementos com o mesmo `group` se selecionam e se movem juntos; o JSON continua plano e o HTML exportado não muda.
- **Réguas e guias**: arraste da régua para criar guias; elementos grudam nelas; devolva a guia à régua para apagar. Ficam só no editor (não vão para o export).
- **Gradientes**: malha (4 cores nos cantos) e várias paradas de cor (linear, radial, cônico).
- **Animações** (10 tipos: aparecer, subir, descer, entrar pelos lados, ampliar, pulsar, flutuar, girar, piscar): entram no HTML exportado e na pré-visualização; no canvas o elemento fica parado para editar.
- **Efeitos**: desfoque, brilho, contraste, saturação, matiz, cinza e 16 modos de mistura.
- **Cadeado** (botão ao lado do nome no Inspetor, Ctrl+L, ou na lista de Camadas): o elemento não move, não redimensiona e não gira (arrastar, setas, alinhar, Inspetor e transformação em grupo o ignoram). Clicar nele no canvas o seleciona de novo e a seção "Posição e tamanho" aparece recolhida e travada, para focar nas outras seções. Arrastar sobre um trancado faz seleção em área.
- **Cadeado por seção**: cada seção do Inspetor (Camada, Posição, Texto, Preenchimento, Borda, Sombra, Efeitos…) tem um cadeado no cabeçalho. Trancada, fica recolhida e travada, para organizar o que já está pronto; o botão **Tudo** tranca ou destranca todas (também com várias seleções). "Aplicar a todos" do estilo padrão e a escala em grupo respeitam as seções trancadas. Fica em `el.lockedSecs`; o cadeado de "Posição e tamanho" é o mesmo `el.locked`.
- **Contorno das letras e texto justificado** (seção "Texto" do Inspetor): *Contorno das letras* (espessura em px) e *Cor do contorno* desenham a borda de cada letra; *Letra vazada* tira o miolo e deixa só o contorno (vence o preenchimento em degradê). *Alinhar → Justificado* estica as linhas até as duas bordas da caixa. A captura de página (favorito, GitHub e linha de comando) traz o contorno e o justificado do site original; o contorno vale para o elemento inteiro, não para palavras soltas.
- **Recortar** (seção "Recortar" do Inspetor): *Apagar área* (retângulo ou elipse arrastados sobre a seleção) e *Subtrair* (a forma mais à frente morde as de baixo; pode ser mantida ou consumida). Não destrói: guarda `p.cuts` e renderiza como máscara CSS, igual no canvas e no HTML exportado; "Remover recortes" devolve a forma inteira. Depois do recorte a caixa de seleção, as alças, o alinhar, o encaixe, os campos X/Y/Largura/Altura e o clique passam a valer só para a parte que sobrou (`p.vis`); o elemento continua desenhado inteiro por baixo. Limites: o elemento continua sendo um só (não vira duas peças), sombras externas são cortadas junto e blob recorta como elipse.
- **Transformar seleção**: com 2 ou mais elementos aparecem alças de escala e de rotação na caixa da seleção (Shift: proporção / passos de 15°) e campos "Girar (°)" e "Escala (%)" no Inspetor. Texto, cantos, borda e sombra acompanham a escala; trancados ficam parados.
- **Estilo padrão** (seção "Estilo padrão" do Inspetor, para textos soltos e formas): escolha quais características contam (fonte, cor, preenchimento, borda…), "Usar como padrão dos novos", "Aplicar a todos da tela/do projeto". Fica em `project.styles`; botões, cards e demais componentes mantêm o visual deles.
- **Celular e tablet** (até 860px de largura, `js/celular.js`): a área de desenho ocupa a tela e Ferramentas / Inspetor viram gavetas que sobem da barra de baixo; em tela de toque os controles têm pelo menos 44px. Um dedo no vazio move a vista, dois dedos dão zoom, toque duplo no texto edita. A seleção por área continua só no mouse. Teste: `test/estudio-celular.test.js`.

## Ainda não existe
Estilos de pintura, isométrico, low poly, espirais, espaço negativo, blob morph, animação de gradiente e linha do tempo de animações, grupos aninhados.
