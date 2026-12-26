# Roteiro: Ingamen Studio, como foi feito

Vídeo deitado (1920×1080), uns 75 s, feito por `video/como-foi-feito.html`.
O personagem é o **Hanko**: o carimbo vermelho da marca, com a flor da logo na cabeça. Ele atravessa o vídeo,
aponta para as coisas e "carimba" a primeira e a última virada de cena.

## Como gerar a voz

1. Gere **um áudio por bloco** abaixo, com a mesma voz, e salve em `video/voz/` como `01.mp3`, `02.mp3`... até `09.mp3`.
2. Rode `node video/render.mjs --pagina como-foi-feito.html --voz video/voz`.
   Cada cena passa a durar o tamanho do seu áudio (mais 0,6 s de folga), e os áudios entram no vídeo, cada um no início da sua cena.

Dica para a voz: tom de conversa, animado sem exagero, ritmo médio. Números por extenso já estão escritos
como devem ser lidos.

## Blocos

| # | Cena (tempo previsto) | Fala |
|---|---|---|
| 01 | Abertura: logo, o Hanko chega e acena (7 s) | Esse é o Ingamen Studio: um estúdio de telas que roda no navegador, sem login e sem instalar nada. |
| 02 | Importar: três peças caem, link sendo digitado, vira tela (12,5 s) | Comece importando: um projeto do seu computador, as páginas de um repositório no GitHub, ou só o link de um site publicado, até os montados com JavaScript. Tudo vira uma tela editável. |
| 03 | Editar: etiquetas apontam réguas, grupo, malha e animação (7,5 s) | Aí é só editar: arrastar, alinhar com réguas e guias, agrupar, pintar com gradiente de malha e animar. |
| 04 | Temas: o Studio troca de cor, e o Hanko junto (4,5 s) | E o próprio Studio troca de roupa, com quatro temas. |
| 05 | Textos: a lista de textos, alguém digitando (8,5 s) | No modo Textos, todo o texto do site aparece numa lista só: você reescreve, traduz e marca o que já revisou. |
| 06 | Tamanho real: régua em cm, Baixar PNG, o desenho com as medidas (10,5 s) | Vai imprimir? A régua mede em centímetros, e o PNG sai em trezentos dpi, no tamanho exato da régua. Perfeito pra um decalque de tatuagem. |
| 07 | Exportar: o HTML (5 s) | Terminou? Exporte um HTML limpo, pronto pra publicar. |
| 08 | Por dentro: as peças caem, contador de testes, carimbo (13 s) | Por dentro, ele é pequeno de propósito: HTML, CSS e JavaScript puros, sem framework e sem build. São mais de duzentos e cinquenta testes automáticos, e depois da primeira visita ele abre até sem internet. |
| 09 | Fecho: logo, frase e endereço (6,5 s) | Ingamen Studio. Crie no navegador, sem login. |

## Sem voz

`node video/render.mjs --pagina como-foi-feito.html` gera o vídeo mudo com os tempos previstos acima.
Os textos na tela contam a história sozinhos.
