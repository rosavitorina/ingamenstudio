# Vídeos

Todos os vídeos prontos ficam em `video/prontos/`. Cada um é gerado quadro a quadro por um roteiro (precisa de `ffmpeg`).

| Vídeo | O que mostra | Onde aparece | Como gerar |
|---|---|---|---|
| `navegar.mp4` | Navegar e capturar: o favorito num site e um projeto do GitHub | Landing | `node video/navegar.mjs` |
| `importar.mp4` | Colar um link e a página virar tela | Landing, gaveta Importar | `node video/pecas/importar.mjs` |
| `estudio.mp4` | Arrastar, esticar, trocar cor e exportar | Landing, gaveta Studio | `node video/pecas/estudio.mjs` |
| `reguas.mp4` | Réguas, grupos e malha | Landing, gaveta Precisão | `node video/pecas/reguas.mjs` |
| `textos.mp4` | Modo Textos | Landing, gaveta Textos | `node video/pecas/textos.mjs` |
| `como-foi-feito.mp4` | Apresentação de 75 s com o Hanko, sem voz (falas em `roteiro.md`) | Só aqui | `node video/render.mjs --pagina como-foi-feito.html` (precisa do GSAP em `libs/gsap`) |
| `importar-morgan.mp4` | Importar e montar o site da Morgan Tattoo | Só aqui | `node video/importar-morgan.mjs` |
| `importella-reel.mp4` | Reel vertical, com o nome antigo (Importella) | Só aqui | `node video/render.mjs` (precisa do GSAP em `libs/gsap`) |

Os roteiros que usam o site da Morgan aceitam `--morgan <pasta>`. Para conferir só alguns quadros: `--quadros 0,60,300`.
