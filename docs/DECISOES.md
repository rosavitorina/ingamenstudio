# Decisões

Uma linha por decisão: data, o que ficou decidido, por quê e quanto custa se estiver errada. Decisão não é apagada:
quando mudar, entra uma nova que diz qual substitui ("substitui D3").

| # | Data | Decisão | Por quê | Se estiver errada |
|---|---|---|---|---|
| D1 | 11/2026 | HTML, CSS e JS puros, sem framework nem build | Abre direto do disco, roda offline, qualquer pessoa entende o código | Médio: refazer telas se um dia precisar de framework |
| D2 | 11/2026 | Sem login nem conta | Usar na hora; nada de dados pessoais guardados | Baixo: dá para acrescentar depois |
| D3 | 08/12/2026 | Publicar = merge na `main`; merge sem perguntar depois de testar ("sempre merge") | Agilidade; projeto de uma pessoa | Médio: algo quebrado vai ao ar. Mitigação: check `testes` no GitHub (D6) |
| D4 | 12/2026 | Hospedagem no Cloudflare Workers com assets estáticos; domínio ingamenstudio.com.br (16/12/2026) | Grátis, rápido, Worker para a captura por link | Baixo: o site é estático e muda de hospedagem fácil |
| D5 | 12/2026 | Captura por link pelo Worker (Browser Run), com limite de 10 por dia por pessoa (KV) | É a única função que precisa de servidor; o limite segura o custo | Médio: custo do Cloudflare se o limite falhar |
| D6 | 17/12/2026 | GitHub Actions roda `npm test` em todo push e PR | A `main` vai ao ar sozinha; sem isso nada conferia o que sobe | Baixo: minutos do plano grátis |
| D7 | 17/12/2026 | `AGENTS.md` é a fonte única de regras para IA; `CLAUDE.md` só importa | Claude, Codex e Gemini seguem as mesmas regras | Baixo |
| D8 | 24/12/2026 | CSP no editor (`script-src 'self'` + hash do script do HTML exportado + `static.cloudflareinsights.com`, do Web Analytics) e limpeza de tipo e valor em tudo que vem de fora (captura, `.json`, GitHub) | Capturas e projetos feitos à mão rodavam script no Studio, onde fica o token do GitHub | Baixo: script inline novo no editor não roda; mudar o script de `exportHTML` pede trocar o hash (o teste avisa qual) |
| D9 | 23/12/2026 | Repositório renomeado para rosavitorina/ingamenstudio; CLI (`cli/importella.js`, pasta `importella-out`), chaves `importella:*` e o `name` do `package.json` ficam | Nome do produto; trocar as chaves apagaria temas e tokens salvos | Baixo: o GitHub redireciona o nome antigo |
| D10 | 24/12/2026 | Tela importada guarda a captura original (`screen.original`) para a prévia comparar; a prévia abre num painel dentro do Studio, com iframes sandbox | A issue #24 pede comparar com o estado importado e ampliar a prévia | Médio: a tela importada ocupa cerca do dobro no projeto salvo; há "Esquecer o original" |
| D11 | 24/12/2026 | Links das páginas importadas viram vínculo entre telas só com destino único (`js/vinculos.js`): a query conta (sem parâmetros de rastreio), âncora não, rota por hash não liga; no GitHub, caminho exato do repositório ou, para link absoluto, a raiz de onde a própria página é publicada (`docs/`, `public/`, `/<repo>/`); fora do GitHub, `sobre/` e `sobre.html` são a mesma página (o servidor é quem decide); entre telas da mesma página, vale a de mesma largura; o vínculo automático é refeito a cada importação e a escolha à mão nunca é mudada | A #24 pede ligar sem inventar vínculo | Médio: um site que use a mesma URL para páginas diferentes (ou o contrário) liga a menos; a pessoa liga à mão |
| D12 | 26/12/2026 | Prévia interativa só para GitHub, no computador, rodando no Worker separado `ingamenstudio-caixa`, com CSP sem `fetch`; o Studio só aceita a captura que pediu | Usar a página e capturar estados sem dar ao código de terceiros acesso ao Studio (#24) | Alto se o isolamento falhar: por isso foi medido antes (`docs/LIMITES.md`) |
| D13 | 26/12/2026 | Repositório público, recomeçado com um commit só; o histórico anterior fica num repositório privado | O site é MIT e os links "Ver no GitHub" precisam abrir para todo mundo | Baixo: o histórico antigo continua guardado |
