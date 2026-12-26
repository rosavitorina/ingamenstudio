# Ingamen Studio: instruções para agentes

Fonte única de regras para qualquer IA neste repositório (Claude lê pelo `CLAUDE.md`, que só importa este arquivo).
Responda, escreva commits, PRs e textos do site em **português do Brasil**, simples.

O Ingamen Studio é um estúdio de telas que roda no navegador, sem conta: importa sites (por link, do GitHub ou do
computador), edita e exporta HTML limpo. No ar em https://ingamenstudio.com.br (Cloudflare Workers, deploy automático
a cada push na `main`). Repositório: `rosavitorina/ingamenstudio` (público: nada de dado pessoal em arquivo, commit, PR ou issue).

## Mapa

| Caminho | O que é |
|---|---|
| `index.html` | Landing (mesa de peças, gavetas com vídeo) |
| `editor-telas/` | O Studio: `index.html` + `js/*.js` (sem build) + `captura.js` (o favorito de captura) |
| `texto/` | Modo Textos (reescrever as frases de um site) |
| `cli/` | Importador por linha de comando (`node cli/importella.js`) |
| `worker/` | Worker do Cloudflare: `/api/importar` (captura por link com Browser Run, limite diário em KV) |
| `caixa/` | Página que roda o projeto da prévia interativa (`editor-telas/js/interativo.js`), em **outro site**: Worker `ingamenstudio-caixa`, fora do Worker principal pelo `.assetsignore`. Mudou algo aqui, publique à parte: `npx wrangler@4 deploy -c caixa/wrangler.jsonc` |
| `sw.js` | Modo offline: a lista `ARQUIVOS` é escrita à mão e `test/offline.test.js` confere |
| `video/` | Roteiros que geram os vídeos quadro a quadro (`video/lib.mjs`, `video/pecas/`). Todos os vídeos prontos ficam em `video/prontos/` (lista em `video/README.md`) |
| `test/` | `node --test` + Playwright |
| `docs/DECISOES.md` | Decisões de produto e de técnica, com data e motivo |

## Comandos

```bash
npm ci && npx playwright install chromium   # primeira vez
npm test                                    # suíte inteira (node --test test/*.test.js)
node --test test/landing.test.js            # um arquivo
```

O GitHub Actions (`.github/workflows/testes.yml`) roda `npm test` em todo push e PR. Não diga que está pronto sem a suíte
verde localmente.

## Como trabalhar

1. Trabalhe numa branch (worktree em `../ingamenstudio-wt/<nome>`), nunca direto na `main`.
2. Escreva ou ajuste o teste junto com o código. Bug corrigido ganha teste que falharia sem a correção.
3. Rode `npm test` e veja a saída antes de dizer que terminou.
4. Abra o PR no formato do template (`.github/pull_request_template.md`).
5. **Publicar = merge na `main`.** A dona autorizou "sempre merge" depois de testar (08/12/2026). Antes de juntar, espere o
   check do GitHub ficar verde. Depois, confira o site no ar.
6. Mudança grande, difícil de desfazer ou que vai para outra pessoa: siga o ciclo de `../REVISAO-INDEPENDENTE.md` (fora do
   repo, na pasta `projetos`).

## Nunca

- Nunca `git push --force` na `main`, nunca `--no-verify`, nunca reescrever histórico publicado.
- Nunca pôr segredo no repositório (token, chave do Cloudflare, `.env`). Configuração do Worker fica no painel.
- Nunca colocar dado de fora (captura, GitHub, link, arquivo importado) cru em `innerHTML`: passe por `esc()`
  (`editor-telas/js/util.js`) ou monte com `textContent`/DOM. Nunca `eval` nem `new Function` com dado de fora.
- Nunca script inline nem atributo `on*` no editor: a CSP de `editor-telas/index.html` bloqueia (D8). Dado de fora entra no
  projeto só por `limparElemento`/`limparValores` (`editor-telas/js/projeto.js`).
- Nunca rodar código de terceiros sem o aviso de risco (`--confio`, `docs/LIMITES.md`).
- Nunca apagar trabalho que não é seu: confira `git status` e worktrees antes de remover algo.
- Arquivo novo na raiz ou em pasta servida vai para o ar. O que não é do site entra em `.assetsignore`.

## Estilo

- HTML, CSS e JS puros, sem framework nem etapa de build. Siga o que já existe no arquivo.
- Comentários só para o "porquê", em português.
- Textos do site curtos e sem promessa que o projeto não cumpre (`test/landing.test.js` confere alguns).
