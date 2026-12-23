# F07 — Contrato

Pré-requisitos: [preparação comum](../../contract-env.md). Sessões: `a`, `b`, `p`. Cenário base, repetido quando o item precisar: evento de lotação 5 publicado por A; pela API, um ingresso com final 0003 (T5), um com 0001 (T6) e um com 0002 (T7); espere T6 `confirmed` e T7 `declined`; cancele com `POST /organizador/eventos/{id}/cancelar` antes de 30 s da compra de T5.

| Item | Critérios | Verificação | Resultado esperado |
|---|---|---|---|
| C01 | AC-F07-1, AC-F07-2 | Cenário base; consulte os três pela API em até 10 s. | Gestão mostra "Cancelado"; T6 `refunded`, T5 `cancelled`, T7 `declined` |
| C02 | XF-F07-F03-1 | Espere 45 s da compra de T5 e consulte de novo. | T5 segue `cancelled` e T6 `refunded`; no banco, a resposta de T5 em `gateway_responses` tem `processed_at` |
| C03 | AC-F07-3, XF-F07-F02-1 | Abra a gestão do evento cancelado; envie `editar` (dados válidos), `publicar` e `cancelar` direto. | Sem formulário de edição, publicação ou cancelamento; os envios voltam com mensagem e o banco não muda |
| C04 | AC-F07-1 | Envie `cancelar` para um rascunho. | Rejeitado com mensagem; segue rascunho |
| C05 | AC-F07-4 | Como B, `p` e `anon`, envie `cancelar` para um evento publicado de A. | B recebe 404, os outros são redirecionados para fora; o evento segue publicado |
| C06 | XF-F07-F04-1 | Como `p`, compre na vitrine com 0001 e com 0003; cancele o evento; abra `/`, `/eventos/{id}` e `/meus-ingressos`; tente comprar por requisição direta. | Fora da vitrine, página 404, compra recusada; "Meus ingressos" mostra "estornado" e "cancelado" |
| C07 | XF-F07-F05-1 | Liste pela API e compre o evento cancelado. | Fora da listagem; 404 `{"error":"event_not_available"}` |
| C08 | XF-F07-F06-1 | Abra a seção de check-in e envie o código de T6 direto para a rota. | "Evento cancelado" no lugar do campo; o envio não marca check-in |
| C09 | AC-F07-2 | Em 5 eventos de lotação 30, dispare ao mesmo tempo 30 `curl` de compra pela API com final 0001 e o cancelamento. Após 6 s, conte os ingressos por status. | Nenhum `pending` nem `confirmed` nos eventos cancelados |
