# F05 — Spec: API de parceiros

## Decisões
- **Contrato fixo:** rotas, campos, status e códigos de erro são os do brief, sem campos a mais.
- **Chave antes de tudo:** cada rota passa por `withPartnerKey`, que compara `X-Api-Key` com `PARTNER_API_KEY` em tempo constante e responde 401 antes de ler o corpo ou o banco. Sem a variável configurada, nenhuma chave é aceita.
- **Listagem:** `listEventsOnSale` com `availableSeats` (de `seats.ts`) e `startsAt` em ISO 8601 com `-03:00` (`toBrasiliaIso`).
- **Compra:** lê o JSON; corpo que não é objeto JSON vira `invalid_request`. O resto é `purchaseTicket`, que já verifica os erros na ordem do contrato. A rota só traduz: `invalid_request` 422, `event_not_available` 404, `sold_out` 409, sucesso 202.
- **Sem vínculo com conta:** a compra não envia `buyerId`, mesmo que o e-mail seja de um participante.
- **Consulta:** qualquer ingresso, de qualquer canal; `checkedIn` é `checked_in_at` não nulo.
- **Sem cache:** respostas com `Cache-Control: no-store`.

## Arquivos
`src/server/partner.ts`, `src/app/api/partner/events/route.ts`, `src/app/api/partner/events/[eventId]/purchases/route.ts`, `src/app/api/partner/tickets/[ticketId]/route.ts`, `tests/partner-api.test.ts`.
