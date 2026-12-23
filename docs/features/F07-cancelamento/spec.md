# F07 — Spec: Cancelamento

## Decisões
- **Uma transação:** `cancelEvent` trava o evento com `lockEvent`, muda o status para `cancelled` e atualiza os ingressos. Ou tudo muda, ou nada muda, na hora, bem abaixo dos 10 segundos do brief.
- **Um só `UPDATE` nos ingressos:** `pending → cancelled` e `confirmed → refunded` em um `CASE`. Se o gateway confirmar um ingresso no mesmo instante, o PostgreSQL espera e reavalia a linha com o valor novo, então ele vira `refunded`. Dois comandos separados poderiam deixar passar esse caso.
- **Resposta atrasada:** F03 só muda ingresso `pending`; depois do cancelamento, a resposta é consumida sem efeito.
- **Irreversível:** `updateEvent` e `publishEvent` já rejeitam evento cancelado. Não existe rota para reabrir.
- **Check-in anterior:** `checked_in_at` é mantido como registro. O painel conta check-ins só entre confirmados.
- **Tela:** a seção aparece só em evento publicado, com uma confirmação obrigatória. Depois, a gestão mostra "Cancelado" e o painel, sem edição.
- **Rota:** `POST /organizador/eventos/{id}/cancelar`; evento alheio responde 404; rascunho e já cancelado voltam com mensagem.

## Arquivos
`src/server/cancellation.ts`, `src/app/organizador/eventos/[id]/cancel-section.tsx`, `src/app/organizador/eventos/[id]/cancelar/route.ts`, uma linha em `[id]/page.tsx`, `tests/cancellation.test.ts`.
