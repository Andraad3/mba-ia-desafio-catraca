# F08 — Spec: Painel do evento

## Decisões
- **Uma consulta:** os números saem de um único `SELECT` agregado sobre os ingressos do evento, então são todos do mesmo instante.
- **Definições:** Confirmados, Pendentes e Estornados contam por status. Check-ins contam `confirmed` com `checked_in_at`. Receita soma `tickets.price_cents` dos `confirmed`, nunca o preço atual do evento. Recusados e cancelados não entram em número algum.
- **Vagas disponíveis:** `availableSeats` de `seats.ts`, a mesma conta da vitrine e da API.
- **Dono:** a página já buscou o evento com `findOwnedEvent`, e a consulta filtra por `organizer_id` também.
- **Tela:** seção "Painel" em todos os estados do evento, inclusive cancelado, com `<dl>` de rótulo e valor; a Receita usa `formatPrice`.
- **Relação com F07:** sem dependência de código. O encontro é coberto por `XF-F08-F07-1`, e a avaliação roda com F07 integrada.

## Arquivos
`src/server/dashboard.ts`, `src/app/organizador/eventos/[id]/dashboard-section.tsx`, uma linha em `[id]/page.tsx`, `tests/dashboard.test.ts`.
