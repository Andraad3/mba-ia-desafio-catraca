# AGENTS.md — Catraca

Porta de entrada dos agentes. A Catraca vende ingressos para eventos pequenos. O comportamento é definido por [`docs/brief.md`](docs/brief.md) (R01 a R13); em conflito, o brief vence.

## Comandos

| Ação | Comando |
|---|---|
| Subir (build, migração, seed) | `./scripts/up.sh` |
| Derrubar | `./scripts/down.sh` (`--clean` apaga também o banco) |
| Gates (lint, tipos, testes, documentos) | `./scripts/gates.sh` |
| Rodar a seed de novo | `./scripts/seed.sh` |
| Avaliar uma feature | `./scripts/evaluate.sh F01` |
| Reconstruir `docs/state.json` pelos relatórios (inclusive após conflito) | `node scripts/sync-state.mjs` |
| Fluxo do avaliador (passos 2 a 16) | `node scripts/flow.mjs` |

O runtime é só Docker; no host bastam Git e Node LTS. Não suba servidor direto no host.

Cada branch `feat/F0N-…` usa projeto Compose e porta próprios (`catraca-f0N`, `308N`), definidos em `scripts/env.sh`. Assim worktrees rodam ao mesmo tempo. Nas demais branches: `catraca` e `3080`.

## Mapa

| O quê | Onde |
|---|---|
| Brief e PRD | `docs/brief.md`, `docs/PRD.md` |
| Estado do projeto | `docs/state.json` |
| Spec, plano, contrato e relatórios | `docs/features/F0N-<nome>/` (`spec.md`, `plan.md`, `contract.md`, `evals/`) |
| Preparação comum dos contratos | `docs/contract-env.md` |
| Páginas e rotas | `src/app/` |
| Regras de negócio | `src/server/` |
| Migrações | `migrations/` |
| Testes | `tests/` |

## Fluxo de trabalho

1. Leia o PRD e a pasta da feature. Só comece quando as dependências estiverem `done` em `docs/state.json`.
2. Implemente na branch `feat/F0N-<nome>`, um commit por etapa do plano.
3. Rode `./scripts/gates.sh` até passar.
4. Avalie com `./scripts/evaluate.sh F0N`. **Quem implementa não avalia** e não escreve relatório.
5. Item reprovado: corrija o produto e avalie de novo. Só mude o contrato se ele contrariar o brief, em commit separado que explique o motivo.
6. Abra o PR para a `main`. Merge com merge commit, nunca squash.

Relatório em `evals/` é imutável depois de commitado. Uma nova avaliação cria um novo arquivo.

## Regras do código

- **Lotação (R07):** a compra trava a linha do evento (`SELECT … FOR UPDATE`) e conta as vagas na mesma transação. Compra, edição, cancelamento e check-in travam o evento primeiro, e só depois tocam em ingressos.
- **Uma compra só:** vitrine e API chamam `purchaseTicket`. Não duplique a regra.
- **Status:** toda transição é um `UPDATE` com o status de origem no `WHERE`. A tabela de transições está no PRD, seção 3.
- **Vagas:** use `src/server/seats.ts`. Não recalcule em outro lugar.
- **Valor pago:** use `tickets.price_cents`, nunca o preço atual do evento.
- **Dono (R13):** toda leitura ou escrita da área de organizador filtra por `organizer_id`. Evento alheio responde como inexistente.
- **API de parceiros:** o contrato do brief é fixo.
- **Cartão:** nunca grave nem registre em log o número.
- Formulários são HTML com `POST` e redirect 303, verificáveis com `curl`.
- Identificadores em inglês; textos de interface, documentos e commits em português.
- Teste de regra de banco usa PostgreSQL real, sem mock.
