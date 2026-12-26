# Modo Textos

## Das telas do estúdio

1. No estúdio, clique em **Textos** (no topo). Abre a página de reescrita com os textos de todas as telas (títulos, parágrafos, botões, links, campos), um bloco por tela.
2. Escreva a versão nova ao lado do original, em português e/ou inglês; a prévia mostra como fica.
3. Escolha o idioma nas abas e clique em **Aplicar no estúdio**: os textos das telas são trocados (Ctrl+Z no estúdio desfaz). Clicar em **Textos** de novo atualiza a lista e mantém o que já foi escrito.

Texto com formatação só em parte das letras (negrito, cor) volta sem essa formatação se for reescrito; a página avisa quantos são.

## Do código de um site

Para quem gera o site com IA e só quer reescrever as frases, sem abrir o estúdio.

1. **Extrair:** `node cli/importella.js textos <pasta> --saida importella-out`
   Lê os `.html` da pasta e grava `textos.json`: títulos, parágrafos, botões, links, `alt`, `aria-label`, `title`, e o título e a descrição da página, organizados por arquivo e seção. Itens sem nenhuma letra ("+", "100%") ficam de fora.
2. **Reescrever:** abra `texto/index.html` no navegador, clique em **Abrir textos.json** e preencha as colunas **Português** e **Inglês** ao lado do original. A prévia mostra o texto novo no estilo do elemento, o contador mostra "42 de 120 reescritos" e cada texto pode ser marcado como **revisado**. O trabalho é guardado no navegador; **Salvar** baixa o `textos.json` atualizado.
3. **Aplicar:** `node cli/importella.js aplicar textos.json --idioma en --saida importella-out/en`
   Copia o código-fonte e troca só os textos desse idioma. A pasta original nunca é alterada.

## Ordem e "Filtrar por"

Os textos aparecem na ordem da referência, agrupados por arquivo e seção. Os avulsos (textos sem nenhuma letra, como "_", "1" ou "100%", ou de um caractere só) vão para o bloco "Avulsos: números e símbolos", no fim. O menu "Filtrar por" mostra as frases maiores ou menores primeiro (sem os títulos, com uma etiqueta dizendo de onde cada texto veio; os avulsos continuam no fim), só os números e símbolos ou só os pendentes. A busca funciona junto com qualquer opção, e a escolha volta para "Ordem da referência" quando a página é aberta de novo.

## O que não acompanha (e a ferramenta avisa)

- **Só HTML puro nesta versão.** JSX, Vue, Svelte, templates (`.ejs`, `.hbs`, `.php`…) e a exportação em JSON/CSV ficam para depois; os arquivos desses tipos são listados num aviso.
- **Texto montado por JavaScript** aparece na página, mas não está no código. O comando `textos` sobe o app, compara o texto renderizado com o do código e lista o que sobrou em `dinamicos` (use `--sem-app` para pular essa checagem).
- **Código que mudou depois da extração:** cada texto guarda o trecho original e a posição; se não casar mais, a troca daquele texto é pulada com aviso (nunca em silêncio). Extraia de novo.
- **Texto com tags dentro** (`<p>Faço <b>isso</b></p>`) vira um item "misto": o HTML interno é editável e entra como está. Texto comum é escapado (`<`, `&`).
