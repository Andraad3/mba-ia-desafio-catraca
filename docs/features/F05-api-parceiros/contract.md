# F05 — Contrato

Pré-requisitos: [preparação comum](../../contract-env.md). `$KEY` é a chave de parceiro. Eventos são criados e publicados pelas rotas do organizador (`new_event`, `post a /organizador/eventos/{id}/publicar`).

| Item | Critérios | Verificação | Resultado esperado |
|---|---|---|---|
| C01 | AC-F05-1 | Chame as três rotas sem `X-Api-Key` e com chave errada; na compra, use também corpo inválido. | Seis ou mais respostas 401 com exatamente `{"error":"unauthorized"}` |
| C02 | AC-F05-2, XF-F05-F02-1 | Crie evento com lotação 2 e preço `100,00`; liste; publique; liste. | Ausente como rascunho; publicado, tem só os campos `id`, `name`, `startsAt`, `priceCents` 10000 e `availableSeats` 2, com `startsAt` igual à hora informada e offset `-03:00` |
| C03 | AC-F05-3, AC-F05-5 | Compre com final 0001 e consulte o ingresso logo e após 5 s. | 202 só com `ticketId`, `code`, `status` `pending`; consulta 200 só com `ticketId`, `code`, `eventId`, `status`, `checkedIn`; chega a `confirmed` com `checkedIn` false |
| C04 | AC-F05-4 | Em evento esgotado, em rascunho e inexistente, compre com corpo inválido: campo faltando, e-mail mal formado, cartão `123`, JSON quebrado, `null`, `[]`. Depois, com corpo válido. | Todo corpo inválido dá 422 `invalid_request`, em qualquer evento; com corpo válido, rascunho e inexistente dão 404 `event_not_available` e o esgotado dá 409 `sold_out` |
| C05 | AC-F05-5 | Consulte `tkt_nao_existe`. | 404 `{"error":"ticket_not_found"}` |
| C06 | XF-F05-F03-1 | Evento de lotação 1: compre com 0004; liste; tente outra compra; após 41 s, consulte e liste. | `availableSeats` 0 e 409; depois `declined` e `availableSeats` 1 |
| C07 | XF-F05-F03-2 | Em dois eventos novos de lotação 5, dispare 30 compras com `xargs -P 30` e `curl`, como no passo 15 do brief. | Em cada um, exatamente 5 respostas 202 e 25 respostas 409 |
| C08 | AC-F05-3 | Compre com `buyerEmail` `participante@catraca.test` e veja `buyer_id` no banco. | `buyer_id` nulo |
