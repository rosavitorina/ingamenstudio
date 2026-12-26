# Limites do Ingamen Studio (importador)

- **Só aplicações web.** Apps Android (como o `quira`) não são capturados; só o que abre num navegador.
- **A captura é uma "foto" editável.** As posições ficam fixas (largura do navegador sem interface, 1440 px): sem layout responsivo e sem o JavaScript da página. Vídeos viram o pôster; `iframe` vira uma caixa cinza.
- **Rotas descobertas** pelo `sitemap.xml` ou pelos links da página inicial (um nível, até `--max`, padrão 30). Rotas que exigem login não são capturadas na v1; as que respondem com erro (404, 500) são puladas e avisadas.
- **Como o app sobe:** script `dev` ou `start` do `package.json` (com `npm install` se faltar `node_modules`) ou, sem isso, um `index.html` na raiz, em `dist/`, `build/` ou `public/`.
- **Risco de rodar código alheio.** Subir um repositório executa `npm install` e os scripts de quem o escreveu, na sua máquina, sem isolamento. Por isso:
  - pasta local: use só projetos seus ou de confiança;
  - link remoto: o comando recusa sem `--confio` e clona com as credenciais do seu próprio `git`;
  - uma versão hospedada só virá com isolamento (contêiner/sandbox).

## Importar do GitHub (estúdio)

- **Só páginas `.html` estáticas.** O JavaScript, `noscript`, `iframe` e atributos `on*` são removidos; nada do repositório é executado (a exceção é a prévia interativa, abaixo, que só roda depois do aviso). Página que depende de JS para aparecer (React, Vue, Vite…) vem vazia e é avisada como não importada; use o importador de linha de comando.
- **Recursos locais** (CSS, `@import`, imagens, fontes referenciadas no CSS) são buscados no repositório e embutidos; arquivos acima de 3 MB ficam vazios. Recursos externos (Google Fonts, CDNs) carregam normalmente.
  Caminhos como `/css/a.css` ou `/nome-do-repo/css/a.css` em sites publicados de uma subpasta (`docs/`, `public/`) são procurados pelo final do caminho; se for ambíguo (mesmo nome de arquivo em várias pastas) o recurso não é adivinhado. O que não carregar (inexistente, grande demais, falha de rede após 2 novas tentativas) aparece como aviso depois da importação.
- **Privados:** o login "Entrar com o GitHub" (OAuth) não funciona numa página estática sem servidor; por isso o acesso é por token pessoal de leitura. O token fica só na memória (ou em `localStorage` se marcar "Lembrar"), vai só no cabeçalho das chamadas a `api.github.com` e nunca entra no projeto salvo nem no HTML exportado.
- **Limite de consultas:** sem token o GitHub permite 60 consultas/hora; com token, 5000. A lista traz até 20 páginas marcadas por vez; repositórios enormes podem ter a lista truncada (avisado).
- Captura em 1440 px de largura, como o importador de linha de comando: posições fixas, sem layout responsivo.

## Importar por link (estúdio)

- **Usa servidor.** É a única função que não roda só no navegador da pessoa: um Worker do Cloudflare abre a página num navegador sem tela (Browser Run) e roda a mesma captura do favorito. Só existe no site publicado.
- **10 importações por dia por pessoa**, contadas pelo endereço IP (guardado só como código embaralhado, por dois dias). Quem divide a mesma rede divide o limite. Importação que falha não desconta.
- **Teto geral de 150 por dia** e um navegador a cada 20 segundos (limites do plano grátis do Cloudflare). Com fila, o estúdio espera e tenta de novo sozinho, até 3 vezes.
- **Só páginas públicas**: `http` ou `https`, porta padrão, sem login. Endereços internos (IP, `localhost`) são recusados. Sites que bloqueiam robôs devolvem a página de bloqueio.
- **Larguras:** 1280 px (Computador) ou 390 px (Celular). A página tem 25 s para abrir e a captura é limitada a 5 MB.

## Vínculos entre telas importadas

Os links das páginas importadas viram "Ao clicar, ir para" só quando a tela de destino foi importada e é a única que
corresponde. Ficam no vínculo à mão, com o motivo no Inspetor:

- rota de app por hash (`#/contato`, `#!/sobre`) e botão cujo destino vem do JavaScript;
- link dentro de componente com shadow DOM, e link no meio de um parágrafo que virou texto rico (a captura não guarda);
- `http` e `https`, ou `www` e sem `www`, do mesmo site (são endereços diferentes);
- telas de rodadas diferentes do importador de linha de comando (cada rodada sobe o site numa porta nova);
- vínculo escolhido à mão para uma tela que depois foi apagada (a escolha à mão não é refeita sozinha);
- a mesma página importada duas vezes na mesma largura (fica ambígua; os vínculos que já levavam a uma das cópias ficam);
- no GitHub, link absoluto para o próprio site publicado (`https://dono.github.io/repo/...`) conta como link para fora.

Quando a mesma página foi importada em Computador e em Celular, cada tela liga com a de mesma largura. O vínculo
automático é refeito a cada importação; o escolhido à mão nunca muda.

## Prévia interativa (Importar → Do GitHub → Navegar e capturar)

A pessoa usa a página do repositório, com o JavaScript dela, e captura o estado que está na tela. O projeto roda na
**caixa**, um site separado (Worker `ingamenstudio-caixa`), e o Studio só recebe de volta a captura que pediu, tratada como
qualquer importação de fora.

- **Bloqueado:** os dados do Studio, `fetch`/XHR/WebSocket (até para arquivo do próprio repositório, como `dados.json`),
  envio de formulário, popups, iframes, `<base>`, `eval` e scripts de outros sites (jQuery por CDN, por exemplo).
- **Não é bloqueado:** imagem, CSS e fonte de `https:` carregam, e por eles o projeto pode levar o conteúdo da própria página
  para fora, como o aviso diz (WebRTC também não é coberto pela CSP; não foi medido). Se o projeto tenta navegar sozinho, o pedido é barrado e a caixa fecha (na hora ou, se
  ele tenta logo ao abrir, em uns 6 s, pela vigia). Abre uma página por vez: a primeira marcada na lista.
- **Não funciona na caixa:** módulo com `import`, `history.pushState` com URL, link dentro de shadow DOM fechado, e imagem do
  repositório que só o JavaScript coloca (carrossel, galeria). `alert` e `confirm` não aparecem (`confirm` responde não).
  Com o foco dentro do projeto, o Esc é dele: use o botão Fechar. `localStorage` fica em memória e zera ao trocar de página.
- **Projeto travado** fecha sozinho depois de uns 6 s sem responder. O navegador não deixa limitar memória nem processador.
- **Tamanho:** a página montada e a captura vão até 8 MB cada.
- **Só em `ingamenstudio.com.br`, no computador.** No celular o botão some até a trava ser medida lá. No Safari e no Firefox
  o isolamento de um laço infinito não foi medido.
- A proteção é o site separado e a limpeza do que volta. O script que o Studio põe na página (a ponte) não é defesa: o
  projeto roda no mesmo documento e pode trocá-lo.

## Prévia interativa: medidas (24/12/2026)

Estas medidas decidiram como ela é (D12). O projeto roda na **caixa**
(`caixa/`), uma página num site separado do Studio, dentro de um iframe com `sandbox="allow-scripts"` (depois ganhou `allow-forms`, com o envio barrado pela CSP). Medido com
`test/estudio-interativo.test.js` e com sondas à mão, no Chromium do Playwright e no Chrome 159 do computador:

- **Laço infinito no projeto:** trava só o projeto. O Studio e a caixa continuam respondendo (CI, com processos por site:
  5 de 5; Chrome normal, sem flag nenhuma: 8 de 8). Sem processos separados por site, o laço trava o Studio inteiro. É o
  caso do Chromium sem `--site-per-process`, e pode ser o do celular, que separa só em parte (falta medir).
- **Tirar a caixa da página** encerra o processo travado em menos de 10 s, e a CPU volta ao normal. Antes disso, um núcleo
  fica em 100%.
- **O projeto não vê o Studio nem a caixa:** documento, `localStorage`, `cookie` e `top.location` dão `SecurityError`, e
  `window.open` não abre nada.
- **Navegar para fora:** o `frame-src 'none'` da caixa barra o projeto de navegar o próprio quadro para fora, e a caixa
  avisa o Studio (`fora`). A Navigation API existe no iframe, mas o `preventDefault` dela **não** cancela essa navegação.
- **Pedidos para fora:** a caixa sozinha deixa sair `fetch` e imagem. A CSP da página montada barra o `fetch`.
  O que sai é só o que o projeto tem; os dados do Studio ficam em outro site.
- **`frame-ancestors`** da caixa: sem `'self'`, o iframe interno carrega igual. Sem o Studio na lista, a caixa é bloqueada.
- **`workers.dev` é sufixo público** (Public Suffix List). Então `ingamenstudio.rovisca.workers.dev` e
  `ingamenstudio-caixa.rovisca.workers.dev` seriam o **mesmo** site, e a prévia interativa só vale a partir de
  `ingamenstudio.com.br`.
- **`www.ingamenstudio.com.br`** responde 404 do Cloudflare. Não serve o site e não entra na lista de origens da caixa.

O que a prévia interativa usa destas medidas:
- a vigia conta só a **falta** do `vivo`: uma mensagem mandada logo antes do laço nunca chega;
- a caixa repassa o que o projeto manda dentro de um envelope (`{de: 'projeto', m}`), para o projeto não se passar
  pela caixa (um `fora` falso);
- `location.reload()` não é barrado e manda um `fora` a cada recarga: o Studio fecha no primeiro e ignora os seguintes.

Falta medir à mão, no Chrome do celular:
- se o laço trava a aba inteira;
- se o cabeçalho `Cross-Origin-Opener-Policy: same-origin` no Studio faz o Android separar o site, sem quebrar os popups
  (Textos e prévia em nova aba).

**Só para repositório do GitHub, e só JS puro.** O Studio tem todos os arquivos e consegue embutir tudo. React ou Vue em
código-fonte (módulos com `import`, etapa de build) não rodam. Para esses, o caminho é o Por link do site publicado.
Site publicado não abre num iframe do Studio (o próprio site bloqueia), então link e favorito ficam no vínculo à mão.
