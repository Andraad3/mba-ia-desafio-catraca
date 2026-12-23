# F03 — Contrato

Pré-requisitos: [preparação comum](../../contract-env.md). Vitrine e API ainda não existem nesta feature: compre com `buy <evento> <cartão> [n]`, que chama a mesma operação que elas usarão. Consulte o ingresso com `sql`. Cartões: `400000000000` + final de 4 dígitos. Tempos são medidos a partir da compra.

| Item | Critérios | Verificação | Resultado esperado |
|---|---|---|---|
| C01 | AC-F03-1, AC-F03-7 | Em evento publicado, `buy` com final 0003, cujo gateway leva pelo menos 30 s. Quando o comando voltar, consulte `processed_at` em `gateway_responses`. Compre também com final 0001 e consulte após 5 s. | A primeira compra volta com `pending` e código de 8 caracteres enquanto `processed_at` ainda é nulo, muito antes dos 30 s; a segunda está `confirmed` em até 5 s |
| C02 | AC-F03-5 | Compre com finais 0001, 0002 e 9999 ao mesmo tempo e consulte a cada 0,5 s, anotando quando cada um muda. | Mudam entre 2 e 5 s (tolerância de 0,5 s da medição): 0001 `confirmed`, os outros `declined` |
| C03 | AC-F03-5 | Compre com finais 0003 e 0004 ao mesmo tempo; consulte aos 29 s e aos 41 s. | `pending` aos 29 s; aos 41 s, 0003 `confirmed` e 0004 `declined` |
| C04 | AC-F03-2, AC-F03-3, AC-F03-5 | Evento de lotação 1: compre com 0002 e, antes de 2 s, compre com 0001. Após 5 s, compre com 0001 de novo. | A segunda dá `sold_out`; depois da recusa, a terceira é aceita |
| C05 | AC-F03-4 | Cinco eventos novos com lotação 5; em cada um, `buy <evento> 4000000000000001 30`. Conte as ocupadas no banco. | Em todos: 5 aceitas, 25 `sold_out` e 5 ingressos no banco |
| C06 | AC-F03-6 | `buy` com `123`, com 17 dígitos e com `400000000000000a`. | `invalid_request` nas três, sem ingresso novo |
| C07 | AC-F03-7 | `sql "select count(*), count(distinct code) from tickets"` | Os dois números são iguais e maiores que 25 |
| C08 | AC-F03-8 | Compre com 0001 e em seguida `docker compose restart app` (com `source scripts/env.sh`). Consulte quando voltar. | O ingresso chega a `confirmed` sem nova compra |
| C09 | XF-F03-F02-1 | Crie um rascunho pela rota do organizador, compre, publique pela rota e compre de novo. Tente também um id inexistente. | `event_not_available` no rascunho e no inexistente; aceita depois de publicado |
| C10 | XF-F03-F02-2 | Evento de lotação 2 e preço 100,00 com 2 ingressos vendidos. Pela rota de edição, reduza a lotação para 1; depois mude o preço para 150,00 e a lotação para 3; compre de novo. | A redução é rejeitada com mensagem e nada muda; a segunda edição é aceita; `price_cents` no banco: 10000, 10000 e 15000 |
