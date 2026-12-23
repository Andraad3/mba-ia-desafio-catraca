# F06 — Spec: Check-in

## Decisões
- **Operação:** `checkIn(organizerId, eventId, code)` trava o evento com `lockEvent`, a mesma trava da compra e do cancelamento, e então avalia a lista de R10 na ordem do brief. Assim, um cancelamento simultâneo acontece por inteiro antes ou depois do check-in.
- **Ordem de R10:** código inexistente ou de outro evento; evento cancelado; não confirmado; já utilizado; liberada.
- **Uso único:** a marca é um `UPDATE … WHERE status = 'confirmed' AND checked_in_at IS NULL`, sob a trava.
- **Código digitado:** aceita minúsculas e espaços nas pontas. Código vazio é tratado como inválido.
- **Resultado na tela:** `POST /organizador/eventos/{id}/checkin` com `code` redireciona para a gestão com `?checkin=<resultado>`; o texto vem de tabela fixa. O campo volta vazio, para a próxima pessoa da fila.
- **Evento cancelado:** a seção mostra "Evento cancelado" no lugar do campo. A rota continua respondendo pela lista.
- **Rascunho:** a seção aparece só depois de publicado, porque rascunho não tem ingressos.
- **Dono:** evento alheio responde 404.

## Arquivos
`src/server/checkin.ts`, `src/app/organizador/eventos/[id]/checkin-section.tsx`, `src/app/organizador/eventos/[id]/checkin/route.ts`, uma linha em `[id]/page.tsx`, `tests/checkin.test.ts`.
