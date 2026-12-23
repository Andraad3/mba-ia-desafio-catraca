# F06 — Contrato

Pré-requisitos: [preparação comum](../../contract-env.md). Ingressos são criados com `buy`. O check-in é `POST /organizador/eventos/{id}/checkin` com `code`; siga o redirecionamento e leia a mensagem na página. O cancelamento é de F07: aqui, simule-o no banco.

| Item | Critérios | Verificação | Resultado esperado |
|---|---|---|---|
| C01 | AC-F06-3, XF-F06-F03-1 | Compre com final 0001. Antes de 2 s, faça o check-in; após 5 s, faça duas vezes; na segunda, use minúsculas e espaços nas pontas. | "Ingresso não confirmado", "Entrada liberada" e "Ingresso já utilizado"; no banco, `checked_in_at` preenchido e status ainda `confirmed` |
| C02 | AC-F06-2 | Compre com final 0002, espere 5 s e faça o check-in. | "Ingresso não confirmado" |
| C03 | AC-F06-1 | Informe `ZZZZZZZZ` e um código vazio. | "Ingresso inválido para este evento" |
| C04 | AC-F06-1, XF-F06-F02-1 | Com ingresso confirmado de evento do organizador B, faça o check-in no evento de A, pela página de gestão de A. | "Ingresso inválido para este evento"; o ingresso de B segue sem check-in |
| C05 | AC-F06-3 | Dispare 10 check-ins simultâneos do mesmo código confirmado. | Um redireciona para o resultado de entrada liberada e nove para o de já utilizado |
| C06 | AC-F06-4 | Como B, participante e `anon`, envie o check-in de um ingresso confirmado no evento de A. | B recebe 404, os outros são redirecionados para fora; o ingresso segue sem check-in |
| C07 | AC-F06-1, AC-F06-2 | No banco, ponha um evento em `cancelled`, com um ingresso `refunded`. Abra a gestão; envie o código do ingresso e depois `ZZZZZZZZ`. | A página mostra "Evento cancelado" no lugar do campo; o primeiro envio resulta em cancelado e o segundo em inválido, na ordem de R10 |
