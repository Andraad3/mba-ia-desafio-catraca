# Catraca

Venda de ingressos para eventos pequenos, com vitrine, área do organizador e API de parceiros. O MVP foi construído em modo agente: cada feature tem spec, plano, contrato e avaliação feita por um agente que não a implementou.

O comportamento está no [brief](docs/brief.md) (R01 a R13).

## Como rodar

Pré-requisitos: Linux ou macOS, Docker com Compose v2, Git e Node.js LTS. Nenhuma chave de pagamento e nenhum `.env`.

| Ação | Comando |
|---|---|
| Subir, com a seed carregada | `./scripts/up.sh` |
| Derrubar | `./scripts/down.sh` |
| Derrubar e apagar o banco | `./scripts/down.sh --clean` |
| Gates: documentos, lint, tipos e testes | `./scripts/gates.sh` |

A primeira subida baixa imagens e dependências e pode levar alguns minutos. Se a porta 3080 estiver ocupada, use `WEB_PORT=3090 ./scripts/up.sh`.

Com o produto no ar, `node scripts/flow.mjs` executa os passos 2 a 16 do Fluxo do avaliador em cerca de um minuto.

## Endereços

| Nome | Endereço |
|---|---|
| `$WEB` | `http://localhost:3080` |
| `$API` | `http://localhost:3080` |

As rotas da API começam em `/api/partner`. O banco não publica porta no host.

## Credenciais

| Conta | E-mail | Senha |
|---|---|---|
| Organizador A | `org.a@catraca.test` | `catraca123` |
| Organizador B | `org.b@catraca.test` | `catraca123` |
| Participante | `participante@catraca.test` | `catraca123` |

Chave de parceiro (`$KEY`), no cabeçalho `X-Api-Key`: `catraca-parceiro-local`

São valores de desenvolvimento, criados para rodar localmente.

## Mapa dos artefatos

| Artefato | Onde |
|---|---|
| PRD | [`docs/PRD.md`](docs/PRD.md) |
| Estado do projeto | [`docs/state.json`](docs/state.json) |
| Porta de entrada dos agentes | [`AGENTS.md`](AGENTS.md) (o [`CLAUDE.md`](CLAUDE.md) aponta para ele) |
| Preparação comum dos contratos | [`docs/contract-env.md`](docs/contract-env.md) |

Cada pasta de feature tem `spec.md`, `plan.md`, `contract.md` e os relatórios em `evals/`.

| Feature | Pasta | Wave | PR |
|---|---|---|---|
| F01 Fundação, harness e contas | [`F01-fundacao`](docs/features/F01-fundacao/) | 1 | [#1](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/1) |
| F02 Eventos do organizador | [`F02-eventos`](docs/features/F02-eventos/) | 2 | [#2](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/2) |
| F03 Motor de compra e gateway | [`F03-compra`](docs/features/F03-compra/) | 3 | [#3](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/3) |
| F04 Vitrine e Meus ingressos | [`F04-vitrine`](docs/features/F04-vitrine/) | 4 (paralela) | [#5](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/5) |
| F05 API de parceiros | [`F05-api-parceiros`](docs/features/F05-api-parceiros/) | 4 (paralela) | [#7](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/7) |
| F06 Check-in | [`F06-check-in`](docs/features/F06-check-in/) | 4 (paralela) | [#6](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/6) |
| F07 Cancelamento | [`F07-cancelamento`](docs/features/F07-cancelamento/) | 5 (paralela) | [#8](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/8) |
| F08 Painel do evento | [`F08-painel`](docs/features/F08-painel/) | 5 (paralela) | [#9](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/9) |

### PRs das waves paralelas

O primeiro commit de cada PR é anterior ao último commit dos outros da mesma wave (horários em UTC, 23/12/2026):

| Wave | PR | Primeiro commit | Último commit |
|---|---|---|---|
| 4 | [#5](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/5) F04 | 15:06:16 | 15:10:44 |
| 4 | [#6](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/6) F06 | 15:06:12 | 15:11:02 |
| 4 | [#7](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/7) F05 | 15:06:17 | 15:11:43 |
| 5 | [#8](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/8) F07 | 15:13:23 | 15:20:55 |
| 5 | [#9](https://github.com/Andraad3/mba-ia-desafio-catraca/pull/9) F08 | 15:13:00 | 15:25:17 |

## Decisões

### Stack
Next.js com TypeScript e PostgreSQL, em Docker Compose. Um só processo serve vitrine, área do organizador e API, então há um só endereço e uma só porta. O acesso ao banco usa SQL direto com o driver `pg`, sem ORM: as garantias do produto dependem de travas e de `UPDATE` condicional, e ficam explícitas no SQL. As telas são formulários HTML renderizados no servidor, o que permite verificar cada regra com `curl`.

### Lotação sob concorrência (R07)
Vitrine e API chamam a mesma função, [`purchaseTicket`](src/server/purchase.ts). Ela abre uma transação, trava a linha do evento com `SELECT … FOR UPDATE` e só depois, em outra consulta, conta as vagas ocupadas e insere o ingresso. Compras do mesmo evento passam uma por vez; as de eventos diferentes não se bloqueiam. Edição, check-in e cancelamento usam a mesma trava.

Como foi comprovado:
- [`tests/purchase.test.ts`](tests/purchase.test.ts) faz 10 rodadas de 30 compras simultâneas em eventos novos de lotação 5, com PostgreSQL real, e também reduz a lotação no meio de uma rajada.
- Sem o `FOR UPDATE`, o mesmo teste falha: um evento de 5 vagas vendeu 13. Ou seja, o teste detecta o problema.
- Os avaliadores de F03 e F05 repetiram a rajada, pela operação e por HTTP.

### Resposta assíncrona do gateway
A compra grava, na mesma transação, o que o gateway simulado vai responder e quando (`gateway_responses`), e volta na hora com `pending`. Um processo de fundo no servidor aplica as respostas vencidas a cada 250 ms ([`gateway.ts`](src/server/gateway.ts)). A agenda fica no banco, então sobrevive a um reinício. A mudança de status exige que o ingresso ainda esteja `pending`: uma resposta que chega depois do cancelamento não altera nada. O número do cartão nunca é gravado.

### Avaliação isolada do implementador
Quem implementa é o Claude Code. Quem avalia é o Codex CLI, em uma sessão nova aberta por [`scripts/evaluate.sh`](scripts/evaluate.sh). Ele recebe o contrato, o brief e o produto no ar, sem nenhum contexto da implementação. O script recusa a avaliação se o avaliador alterar qualquer arquivo além do relatório, e commita o relatório separado. [`scripts/check-docs.mjs`](scripts/check-docs.mjs), que roda nos gates, confere que nenhum relatório mudou depois de commitado e que o estado bate com eles.

Duas features foram reprovadas na primeira avaliação, e os relatórios continuam no repositório:
- **F02:** havia tetos de lotação e preço que o brief não define. O produto foi corrigido.
- **F03:** o contrato exigia resposta em 1 segundo, um limite que não vem do brief e que media a carga da máquina. O contrato foi corrigido em commit próprio e passou a provar que a compra volta antes da resposta do gateway.
