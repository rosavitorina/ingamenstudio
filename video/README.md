# Vídeos

Todos os vídeos prontos ficam em `video/prontos/`. Só os que alguma página do site usa vão para o ar; os outros entram no `.assetsignore` (`test/publicado.test.js` confere). Cada um é gerado quadro a quadro por um roteiro (precisa de `ffmpeg`).

| Vídeo | O que mostra | Onde aparece | Como gerar |
|---|---|---|---|
| `link.mp4` | Colar um link, a página virar tela, mudar texto e cor | Landing, peça 1 | `node video/pecas/link.mjs` |
| `capturar.mp4` | Navegar num site, clicar no favorito e a tela chegar ao Studio | Landing, peça 2 | `node video/pecas/capturar.mjs` |
| `github.mp4` | Um projeto do GitHub funcionando no Studio e virando tela | Landing, peça 3 | `node video/pecas/github.mjs` |
| `editar.mp4` | Guias, fonte e gradiente de malha | Landing, peça 4 | `node video/pecas/editar.mjs` |
| `textos.mp4` | Modo Textos: reescrever uma frase e aplicar | Landing, peça 5 | `node video/pecas/textos.mjs` |
| `comparar.mp4` | A tela editada ao lado da original, rolando juntas | Landing, peça 6 | `node video/pecas/comparar.mjs` |
| `imprimir.mp4` | Régua em cm, PNG a 300 dpi e o papel no tamanho certo | Landing, peça 7 | `node video/pecas/imprimir.mjs` |
| `exportar.mp4` | O HTML exportado aberto no navegador | Landing, peça 8 | `node video/pecas/exportar.mjs` |
| `navegar.mp4` | Navegar e capturar com o Hanko: o favorito num site e um projeto do GitHub | README do projeto | `node video/navegar.mjs` |
| `importar.mp4` | Versão anterior da peça Importar | Só aqui | `node video/pecas/importar.mjs` |
| `estudio.mp4` | Versão anterior da peça Studio | Só aqui | `node video/pecas/estudio.mjs` |
| `reguas.mp4` | Versão anterior da peça Precisão (réguas, grupos e grade) | Só aqui | `node video/pecas/reguas.mjs` |
| `como-foi-feito.mp4` | Apresentação de 75 s com o Hanko, sem voz (falas em `roteiro.md`) | Só aqui | `node video/render.mjs --pagina como-foi-feito.html` (precisa do GSAP em `libs/gsap`) |
| `importar-morgan.mp4` | Importar e montar o site da Morgan Tattoo | Só aqui | `node video/importar-morgan.mjs` |
| `importella-reel.mp4` | Reel vertical, com o nome antigo (Importella) | Só aqui | `node video/render.mjs` (precisa do GSAP em `libs/gsap`) |

Os roteiros que usam o site da Morgan aceitam `--morgan <pasta>`. Para conferir só alguns quadros: `--quadros 0,60,300`.

Os oito vídeos das peças usam o mesmo palco (`video/pecas/palco.mjs` e `palco.html`): legenda grande em cima, câmera e cursor. Gravar um
deles também refaz o print dele em `docs/prints/`.
