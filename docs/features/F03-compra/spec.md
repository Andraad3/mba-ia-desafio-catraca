# F03 — Spec: Motor de compra e gateway

## Decisões
- **Uma operação:** `purchaseTicket` atende todos os canais. Valida e-mail e cartão antes de abrir a transação, e devolve `invalid_request`, `event_not_available` ou `sold_out`, nesta ordem.
- **Lotação (R07):** a transação trava a linha do evento com `SELECT … FOR UPDATE` (`lockEvent`), e só depois, em outra consulta, conta as vagas ocupadas. Em `READ COMMITTED`, cada consulta enxerga o que já foi commitado quando ela começa. Por isso a contagem feita depois da trava inclui a compra que a segurava. Compras do mesmo evento acontecem uma por vez; eventos diferentes não se bloqueiam.
  - Descartado: contar e inserir sem trava (duas compras veem a mesma última vaga), contador no evento (outra fonte de verdade para divergir) e `SERIALIZABLE` com novas tentativas (falhas em rajada).
- **Valor pago (R03):** o preço é lido sob a mesma trava e gravado no ingresso.
- **Gateway assíncrono (R06, R08):** a compra grava, na mesma transação, a resposta futura em `gateway_responses` (resultado e `respond_at`). Um processo de fundo no servidor aplica as respostas vencidas a cada 250 ms. Como a agenda está no banco, um reinício não perde respostas.
- **Hora do agendamento:** usa `clock_timestamp()`, não `now()`. O `now()` é o início da transação e, com fila na trava, encurtaria o atraso.
- **Margem do atraso:** sorteio entre 2 e 4,5 s, e entre 30 e 39 s. Com o ciclo de 250 ms, a resposta visível fica dentro dos limites de 5 e 40 s do brief.
- **Aplicação atômica:** um só comando marca a resposta como processada e muda o ingresso `WHERE status = 'pending'`. Resposta que chega depois do cancelamento não muda nada (R11).
- **Falha isolada:** erro em uma resposta é registrado, e as outras seguem; ela volta no próximo ciclo.
- **Código (R09):** 8 caracteres de um alfabeto sem `0`, `1`, `I`, `O` e `Z`, com unicidade garantida pelo banco e nova tentativa em caso de colisão.
- **Cartão:** nunca é gravado nem registrado em log.
- **Atraso configurável:** `GATEWAY_DELAY_SCALE` multiplica o atraso; o padrão é 1.

## Interfaces providas
| Módulo | O que oferece |
|---|---|
| `#server/purchase.ts` | `purchaseTicket({ eventId, email, cardNumber, buyerId? })` → `{ ticket: { id, code, status } }` ou `{ error }` |
| `#server/gateway.ts` | `simulateGateway`, `processDueResponses`, `startGatewayWorker` |
| `src/cli/purchase.ts` | `<evento> <cartão> [n]`: `n` compras em paralelo pela mesma operação, para contratos e diagnóstico |
