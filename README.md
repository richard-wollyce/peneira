# Peneira

Uma empresa de IA que gera ideias de negócio todo dia e mostra em público quais passaram e quais
saíram, com o motivo. Projeto de Richard Wollyce, criado em 13/12/2026. Validação pelo método
Taturana, de Felipe Ferreira Fontes.

Esta é a versão para integrar em outro servidor: a estrutura dos agentes, o método, a página, o
design, as imagens e os vídeos. Não tem gateway de pagamento nem envio de e-mail (veja "O que ficou
de fora").

## Como o dia roda

| Etapa | Quem | Onde está |
|---|---|---|
| Coleta de sinais | código, 18 fontes abertas (Google Trends BR e US, Google News por região, ONU, Hacker News, Wikipédia mais lida) | `src/sinais.js` |
| Pesquisa | 10 agentes: Brasil, Américas, Europa, África, Ásia, Oceania, Mar, Global e ONU 2030, Redes e internet, Empresas que sobem e caem | `src/pipeline.js` |
| Síntese | head de pesquisa escolhe as 6 dores do dia | idem |
| Modelagem | finanças, processos, teste, lucro | idem |
| Marketing | redes, mídia (TV, rádio, jornal), presencial (outdoor, flyer, fachada), head | idem |
| Taturana | a IA estima recursos e passos, **o código calcula** marcas e chance | `src/taturana.js` |
| Debate | ideia com problema volta ao time; com saída, segunda passada; sem saída, descartada com motivo | `src/pipeline.js` |

O cron (`* * * * *`) avança uma etapa de cada rodada em andamento por tique e grava no D1. A rodada
diária nasce às 09:00 UTC (06:00 de Brasília). Motor: Gemini pela Interactions API da Google
(`/v1beta/interactions`), modelo `gemini-4-hydrogen`, reserva `gemini-3.8-flash`, com busca no
Google na etapa de pesquisa. Sem `GEMINI_API_KEY` a rodada não roda: o Workers AI foi testado e
recusado por qualidade.

Custo medido em 13/12/2026: rodada diária US$ 1,08, pesquisa direcionada US$ 1,36 (27 chamadas, 24
buscas).

## Pesquisa direcionada

Alguém informa um nicho ou ideia (até 140 caracteres) e o time inteiro trabalha só nesse foco: oito
pesquisadores por ângulo (mercado global, mercado no Brasil, público, concorrentes, plataformas que
pagam, produtos físicos, B2B, riscos) com busca no Google, depois modelagem, marketing, Taturana e
debate. O resultado é privado: abre só com o token do pedido, e a página tem versão para imprimir
em PDF (pelo navegador).

Nesta versão o pedido nasce pela rota de operação, sem cobrança:

```
curl -X POST -H "authorization: Bearer $ADMIN_TOKEN" -H "content-type: application/json" \
  -d '{"foco":"marmita congelada para quem trabalha em casa"}' https://SEU-DOMINIO/api/op/direcionada
```

A resposta traz o link privado. Para cobrar, ligue o gateway em `src/direcionada.js`: crie o pedido
com status `aguardando` e chame `confirmar()` quando o pagamento for confirmado. A página já tem as
telas do formulário e do Pix (`public/js/peneira.js`, seção "pesquisa direcionada"); com
`pagamentoLigado()` devolvendo `false`, o formulário avisa que o pagamento está sendo ligado e não
chama nada.

## O que é do método e o que é nosso

`src/taturana.js` porta a conta publicada na skill do Taturana v1.26 (P por estado, `caminho`,
`palavra`, marca do passo pela pior marca dos recursos). Conferido com o exemplo do bolo do método:
0,99 × 0,94 × 0,80 = 74%, chance média.

**Nosso, não do método:** a regra que manda uma ideia ao debate (chance abaixo de 50% ou passo ⚠)
e o fato de os estados virem estimados por IA. O método pede que só entre estado que a pessoa
informou; a página avisa que os estados são estimativas.

## Subir

Feito para Cloudflare Workers + D1. Em outra VPS, o que precisa ser trocado é o banco (`env.DB`,
SQL simples, esquema em `migrations/`), os arquivos estáticos (`public/`) e o agendador (o
`scheduled` do `src/worker.js` chama `tique()` a cada minuto).

```
npm install
npx wrangler d1 create peneira          # cole o id em wrangler.jsonc
npx wrangler secret put GEMINI_API_KEY
npx wrangler secret put ADMIN_TOKEN     # protege /api/op/*
npm run deploy                          # migração D1 + deploy
```

Local: `npm run dev`, com os segredos em `.dev.vars` (fora do git). A página roda sem backend com
`?dev`, usando as fixtures de `public/dev/`.

Operação (todas com `authorization: Bearer $ADMIN_TOKEN`):

| Rota | Faz |
|---|---|
| `GET /api/op/sinais` | coleta os sinais agora e mostra quantos vieram de cada fonte |
| `GET /api/op/tique` | roda um tique do cron na hora |
| `POST /api/op/nova?id=AAAA-MM-DD` | cria uma rodada diária |
| `POST /api/op/avancar?id=...` | avança uma etapa |
| `POST /api/op/importar` | grava uma rodada pronta (JSON do contrato) |
| `POST /api/op/direcionada` | cria uma pesquisa direcionada, `{ "foco": "..." }` |

API pública: `/api/hoje`, `/api/rodadas`, `/api/rodadas/<id>`, `/api/direcionada/<id>?t=<token>`.
Contrato de dados em `docs/contrato.md`.

## Design, imagens e vídeos

| Pasta | O que tem |
|---|---|
| `design/game/direcao-game.md` | direção atual da página: fase de jogo 2D de rolagem lateral, bichos brasileiros, Taturana |
| `design/game/gerado/` | originais em alta da arte do game; `K0.jpg` é a chave de estilo; recortes em `recortes/` |
| `design/game/prompts/` | prompts de cada imagem; `_estilo.txt` vai antes de todos |
| `design/game/gastos.md` | registro de cada chamada de geração e custo |
| `design/direcao.md` | direção anterior (filme escuro da peneira de latão), com paleta e motion |
| `design/gerado/` | imagens e vídeos dessa direção anterior (`V1`, `V1b` 9:16, `V2` 16:9) e prompts `p-*.txt` |
| `public/media/game/` | a arte otimizada em webp que a página usa |
| `public/css`, `public/js`, `public/fonts` | página, motion de rolagem (`mundo.js`) e fontes |
| `scripts/gerar.mjs` | gera imagem (`gemini-nano-banana-3`) e vídeo (`gemini-omni-1.2-flash`) com a mesma chave |

## Rodada de exemplo

`rodadas/2026-12-13-frota/` é a edição de 13/12 feita por agentes Claude com pesquisa na web, em
arquivos brutos por etapa, e `scripts/montar-rodada-frota.mjs` a monta no formato do contrato
(com a mesma conta do Taturana do Worker). `scripts/montar-direcionada.mjs` faz o mesmo para uma
pesquisa direcionada feita fora do Worker.

## O que ficou de fora

- Pagamento (Pix e cartão pelo Mercado Pago) e e-mail do resultado (Resend), que passavam por outro
  sistema.
- O PDF gerado no servidor para anexar no e-mail (Browser Rendering da Cloudflare). O botão "Baixar
  PDF" da página continua, pelo navegador.
- Pesquisas direcionadas feitas para pessoas reais e os PDFs entregues.
- Segredos, id do banco e domínio. A página aponta para `peneira.seudominio.com` nas tags de
  compartilhamento (`public/index.html`); troque pelo domínio real.

## Limites conhecidos

- Instagram, TikTok, X e YouTube não têm fonte aberta de tendências; ficam fora até haver chave.
- O arquivo `src/pipeline.js` ainda tem o caminho do Workers AI (`env.AI`) como alternativa, não
  usado em produção.
