# F04 — Spec: Vitrine e Meus ingressos

## Decisões
- **Vitrine em `/`:** usa `listEventsOnSale`; mostra nome, data, local, preço e "Vagas disponíveis: N" ou "Ingressos esgotados". Funciona sem login.
- **Página do evento em `/eventos/{id}`:** usa `findEventOnSale`; rascunho, cancelado e inexistente respondem 404.
- **Quem vê o quê:** sem vaga, "Ingressos esgotados" aparece no lugar do formulário para qualquer pessoa. Com vaga: o participante vê o formulário, o visitante vê o link para entrar e o organizador vê um aviso de que não compra.
- **Compra:** `POST /eventos/{id}/comprar` com `cardNumber`. Exige participante (`requireRouteRole`), remove espaços do cartão e chama `purchaseTicket` com o e-mail e o id da conta. Não repete regra de lotação nem de evento à venda.
- **Resposta sem esperar o gateway:** sucesso vai para `/meus-ingressos?ok=comprado`; o participante recarrega para ver o status novo.
- **Erros:** `sold_out` volta para o evento com "Ingressos esgotados"; `invalid_request` volta com aviso de cartão; `event_not_available` vai para `/` com "Este evento não está mais à venda". O texto vem de tabela fixa (`Message`).
- **Meus ingressos em `/meus-ingressos`:** só participante. Lista por `buyer_id`, mais recentes primeiro. O nome do evento aparece mesmo que ele tenha sido cancelado, então a consulta não filtra por evento à venda.
- **Rótulos:** pendente, confirmado, recusado, cancelado e estornado, em um único mapa por status.

## Arquivos
`src/server/my-tickets.ts`, `src/app/page.tsx`, `src/app/eventos/[id]/page.tsx`, `src/app/eventos/[id]/comprar/route.ts`, `src/app/meus-ingressos/page.tsx`, `tests/storefront.test.ts`.
