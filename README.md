# Ingamen Studio

**Use agora: [ingamenstudio.com.br](https://ingamenstudio.com.br)**: grátis, sem login, direto no navegador.

O Ingamen Studio é um editor de telas online para quem cria sites e interfaces. Cole o link de qualquer site e ele vira uma tela editável: dá para mexer no layout, nas cores, nas fontes e nos textos, e depois exportar HTML limpo. Também abre páginas de um repositório do GitHub ou arquivos do computador. Depois do primeiro acesso, funciona offline.

- **[Abrir o Studio](https://ingamenstudio.com.br/editor-telas/)**: o editor de telas, com réguas, camadas, componentes, gradientes e exportação.
- **[Modo Textos](https://ingamenstudio.com.br/texto/)**: reescreva as frases de um site ao lado do original e aplique de volta.

Este repositório tem o código do site e duas ferramentas de linha de comando: importar as telas de um site já existente e reescrever só os textos dele.

![O link de um site é colado no Studio e a página vira uma tela editável](.github/importar.gif)

- **Navegar e capturar** (no computador): arraste o botão **CAPTURAR** para a barra de favoritos, navegue em um site até a tela ficar do jeito que você quer, clique nele e cole no Studio. Projeto do GitHub em HTML, CSS e JavaScript puros abre dentro do próprio Studio. [Veja o vídeo](video/prontos/navegar.mp4).
- **Vínculos entre telas:** os links das páginas importadas levam à tela certa na prévia.
- **Antes e depois:** compare a tela editada com a original, lado a lado e com o mesmo zoom.

## Como é por dentro

HTML, CSS e JavaScript puros, sem framework e sem etapa de build: o que está no repositório é o que o navegador roda. O único servidor é um Worker do Cloudflare, usado para importar por link. O projeto do GitHub que você abre roda isolado em outro site, sem acesso ao Studio. Decisões em `docs/DECISOES.md` e limites em `docs/LIMITES.md`.

![Estúdio](docs/prints/estudio.png)

## Estúdio (`editor-telas/`)

Abra `editor-telas/index.html` direto no navegador (sem build, sem servidor). Canvas com dispositivos, componentes, formas, ícones, inspetor, camadas, desfazer/refazer, várias telas, tipografia, gradientes, sombras e efeitos, agrupar, cadeado, recortar formas (apagar área e subtrair), escalar e girar vários juntos, estilo padrão de texto e forma, réguas e guias, gradiente de malha e de várias paradas, negrito, itálico, sublinhado, riscado e cor só no trecho selecionado do texto, sombra suave em camadas, aviso e busca de imagens que não vieram na importação (pela pasta do repositório), texturas (poá, listras, grade, xadrez, zigue-zague), espelhar, mesclar camadas, "Minhas formas", animações, filtros, salvar/abrir `.json` e exportar HTML limpo. Estado e lacunas: `docs/ESTUDIO.md`.

## Importador de repositório

```
npm install && npx playwright install chromium
node cli/importella.js <pasta ou link> [--saida pasta] [--max n] [--confio]
```

Sobe a aplicação, abre cada rota num Chrome sem interface e grava um `.json` por tela em `importella-out/`. No estúdio, use **Importar → Do computador** (no topo, à direita) ou **Capturar → Escolher o arquivo da captura**. Só web (não Android). Rodar código de terceiros tem risco: limites em `docs/LIMITES.md`.

## Importar do GitHub (no estúdio)

**Importar → Por link**: cole o endereço de uma página pública, escolha Computador ou Celular e ela vira uma tela editável, inclusive em sites feitos com React. É a única função que usa servidor: um Worker do Cloudflare (`worker/`, configurado em `wrangler.jsonc`) abre a página num navegador sem tela (Browser Run) e roda a mesma captura do favorito. Limite de 10 importações por dia por pessoa. Só funciona no site publicado, não com o arquivo aberto direto do disco.

**Importar → Do GitHub** no topo: informe `dono/repositorio` (ou o link), escolha as páginas `.html` encontradas e cada uma vira uma tela. Repositório público não precisa de login. Para um **privado**, cole um token de acesso pessoal do GitHub restrito àquele repositório, permissão *Contents: Read-only*; ele só é enviado à API do GitHub. Sem servidor, sem rodar o código do repositório: o JavaScript das páginas é removido antes da captura, então apps feitos com React/Vue/etc. continuam sendo importados pelo importador de linha de comando acima. Imagens do HTML, do CSS e de dentro de SVG vêm embutidas; as que faltam no repositório e as que só o JavaScript da página colocaria (galeria, carrossel) vão para **Componentes → Imagens do repositório**, para arrastar à tela; tudo o que não vier aparece no aviso do fim da importação, com o motivo. Limites em `docs/LIMITES.md`.

## Modo Textos

Reescrever os textos das telas do estúdio: botão **Textos**, reescreva ao lado do original e **Aplicar no estúdio**. Ou só as frases de um site de HTML puro (português e inglês), sem abrir o estúdio: `node cli/importella.js textos <pasta>`, depois `texto/index.html`, depois `aplicar`. Detalhes em `docs/TEXTOS.md`.

![Modo Textos](docs/prints/textos.png)

## Ferramentas parecidas

As mais próximas (extensão do Figma, html.to.design, Builder.io, Source → Design, Onlook) pegam um site ou projeto e levam para o Figma ou para o próprio editor. O Ingamen Studio roda inteiro no navegador, sem conta, importa de página aberta, do GitHub ou de um app rodando, reescreve os textos e devolve HTML limpo. Comparação completa em `docs/COMPARACAO.md`.

## Testes

`npm test` (Playwright + node:test).

## Licença

MIT, ver `LICENSE`.
