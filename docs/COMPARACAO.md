# Ingamen Studio e ferramentas parecidas

Levantamento feito em dezembro de 2026, a partir das páginas e descrições de cada ferramenta (nenhuma foi testada aqui). Recursos e preços mudam; confira antes de decidir.

## Resumo

A maioria das ferramentas parecidas faz uma parte do que o Ingamen Studio faz: pega um site e transforma em design editável, quase sempre **dentro do Figma**. Nenhuma das encontradas junta importar de um site aberto, de um repositório do GitHub e de um app rodando, editar num estúdio próprio, reescrever os textos e devolver HTML limpo.

| | Ingamen Studio | Figma + extensões (html.to.design, Builder.io…) | Source → Design | Onlook | GitQi / git-edit |
|---|---|---|---|---|---|
| Importar de uma página aberta no navegador | Sim (Capturar) | Sim | Não | Não | Não |
| Importar de um repositório do GitHub | Sim, inclusive privado com token | Não | Arquivos do projeto | Projeto local | Edita o próprio repositório |
| Importar app React/Vue rodando (cada rota vira uma tela) | Sim (linha de comando) | Só página por página | Sim (pelos arquivos) | Só Next.js + Tailwind | Não |
| Onde se edita | Estúdio próprio, no navegador | Figma | Figma | Editor próprio (edita o código) | Na própria página |
| Precisa de conta ou servidor | Não | Conta no Figma (e na ferramenta) | Conta no Figma | Projeto Next.js local | GitHub |
| Volta para HTML | Sim, HTML limpo | Depende de outra ferramenta | Não | É o próprio código | Sim |
| Reescrever só os textos e aplicar de volta | Sim (Modo Textos) | Não | Não | Não | Edição de texto na página |
| Código aberto | Sim (MIT) | Não | Não | Sim | Sim |

## As ferramentas

### Site aberto → design editável
- **Extensão do Figma para o Chrome**: transforma um site aberto em camadas editáveis no Figma. Num fórum do Figma, usuários relatam que o resultado ainda não preserva layout e hierarquia de forma confiável. [figma.com](https://www.figma.com/de-de/downloads/chrome-extension/) · [fórum](https://forum.figma.com/ask-the-community-7/looking-for-ootb-capability-or-reliable-way-to-extract-live-webpage-content-into-figma-tried-builder-io-html-to-design-56218)
- **html.to.design**: plugin do Figma. Cola o link, escolhe os tamanhos de tela e importa; páginas com login precisam da extensão. [alternativeto.net](https://alternativeto.net/software/html-to-design/about)
- **Builder.io Visual Copilot**: importa um site pelo link para o Figma ou para o editor da Builder. [builder.io](https://www.builder.io/blog/html-to-figma)
- **Extensões menores** (A2F, Codia Web2Figma, Wireframeit, LatCap): capturam a página e jogam no Figma, quase todas com poucas avaliações. [A2F](https://chromewebstore.google.com/detail/phjimfbmigodkdbldniefiongjkeijdb) · [Codia](https://chromewebstore.google.com/detail/codia-ai-web2figma-import/lgkpkfjpoibickpmjijghililnfhdiad) · [Wireframeit](https://addons.mozilla.org/firefox/addon/wireframeit/) · [LatCap](https://addons.mozilla.org/en-US/firefox/addon/latcap/)
- **Replit Design** e **Canva**: importam um site pelo link; o Replit descreve o resultado como ponto de partida, não cópia fiel. [Replit](https://docs.replit.com/design/import-a-website-into-replit-design) · [Canva](https://www.canva.dev/docs/apps/mcp/tools/import-design-from-url/)

### Projeto ou código → design
- **Source → Design**: plugin do Figma que converte projetos HTML, React, Next.js, Vue e Svelte em camadas, a partir dos arquivos. [fórum do Figma](https://forum.figma.com/showcase-your-work-14/figma-plugin-source-design-turn-html-and-frontend-projects-into-editable-figma-layers-57120)
- **Onlook**: editor visual de código aberto para projetos Next.js com Tailwind; edita o código direto. [github.com/onlook-dev/onlook](https://github.com/onlook-dev/onlook)

### Editar o HTML de um repositório
- **GitQi** e **git-edit**: edição simples de sites estáticos, salvando de volta no GitHub. Bem mais limitados como editor de design. [GitQi](https://swill.github.io/gitqi/) · [git-edit](https://github.com/krispo/git-edit)

## O que é só do Ingamen Studio
- Roda inteiro no navegador, sem conta, sem servidor e sem depender do Figma.
- Importa de três lugares: página aberta, repositório do GitHub (com as imagens dele) e app rodando pela linha de comando.
- Modo Textos: reescrever os textos lado a lado com o original e aplicar de volta.
- Ida e volta: o que foi importado e editado sai de novo como HTML limpo.

## Onde os outros vão mais longe
- O Figma tem colaboração em tempo real, comentários e um ecossistema enorme de plugins.
- Builder.io e Onlook trabalham em cima do código de verdade do projeto (componentes React), em vez de uma cópia.
