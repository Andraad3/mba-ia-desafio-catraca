# F02 — Contrato

Pré-requisitos: [preparação comum](../../contract-env.md). Sessões: `login a org.a@catraca.test`, `login b org.b@catraca.test`, `login p participante@catraca.test`; `anon` é o visitante. A rota de criação é `POST /organizador/eventos` com `name`, `startsAt` (`AAAA-MM-DDTHH:MM`), `venue`, `capacity` e `price`.

A vitrine e a API ainda não existem nesta feature: "à venda" é conferido pela página de gestão ("À venda: Sim/Não") e pelo banco.

| Item | Critérios | Verificação | Resultado esperado |
|---|---|---|---|
| C01 | AC-F02-1, AC-F02-3 | Como A, crie um evento válido (lotação 2, preço `100,00`) e abra a gestão. | 303 para `/organizador/eventos/evt_…`; a página mostra os dados informados, "Rascunho" e "À venda: Não"; no banco, `price_cents` 10000 |
| C02 | AC-F02-1 | Tente criar com lotação `0`, `2.5` e `abc`; preço `0`, `-1` e `abc`; nome e local vazios; data `2027-02-31T20:00`. | Todos voltam ao formulário com mensagem visível; a contagem de eventos no banco não muda |
| C03 | AC-F02-2 | Tente criar com a data de ontem; tente editar um evento existente para a data de ontem. | As duas são rejeitadas com mensagem sobre data no futuro, e o evento existente não muda |
| C04 | AC-F02-3, AC-F02-5 | Publique o evento de C01 pela gestão e tente publicar de novo por requisição direta. | "Publicado" e "À venda: Sim"; a segunda tentativa é rejeitada com mensagem |
| C05 | AC-F02-4, AC-F02-5 | Edite nome, data, local, lotação e preço (`150,00`) do evento publicado. | 303 com sucesso; a gestão mostra os novos valores e o evento segue publicado |
| C06 | AC-F02-6 | Como B, abra `/organizador`; abra a gestão do evento de A; envie `editar` e `publicar` para ele. | A lista de B não tem o evento; tudo responde 404 sem nome nem dado do evento; o banco não muda |
| C07 | XF-F02-F01-1 | Confira no banco o `organizer_id` do evento de C01; abra o endereço da gestão como participante da seed e como `anon`; envie `POST /organizador/eventos` com as duas sessões. | O dono é o organizador A; as duas páginas redirecionam para fora sem dado do evento; nenhum evento é criado |
