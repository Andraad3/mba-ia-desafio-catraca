# F04 — Contrato

Pré-requisitos: [preparação comum](../../contract-env.md). Sessões: `a` (organizador A), `p` (participante da seed) e uma conta nova `n`, criada por `POST /auth/cadastro` com `name`, `email` e `password`. A compra é `POST /eventos/{id}/comprar` com `cardNumber`. Compras de outro canal: `buy`.

| Item | Critérios | Verificação | Resultado esperado |
|---|---|---|---|
| C01 | AC-F04-1, XF-F04-F02-1 | Como A, crie um evento; como `anon`, abra `/` e `/eventos/{id}`; publique e abra de novo. | Rascunho: ausente de `/` e 404 na página. Publicado: `/` mostra nome, data, local, preço e vagas informados |
| C02 | AC-F04-2 | Abra a página do evento como `anon`, `a` e `n`; envie a compra como `anon` e como `a`. | Só `n` vê o formulário; `anon` é levado a `/entrar`, `a` a `/organizador`; nenhum ingresso criado |
| C03 | AC-F04-2, AC-F04-4, XF-F04-F03-1 | Como `n`, compre com final 0001; abra `/meus-ingressos` logo e recarregue até 5 s. | Primeiro "pendente", depois "confirmado"; mostra o nome do evento e o mesmo código que está no banco |
| C04 | XF-F04-F01-1 | Abra `/meus-ingressos` como `p`; como `a` e `anon`, confira o acesso. | `p` não vê o ingresso de `n`; `a` e `anon` são redirecionados |
| C05 | AC-F04-3, XF-F04-F03-2 | Evento de lotação 1: `buy` com final 0002. Antes de 2 s, como `n`, abra a página e envie a compra. Após 5 s, abra de novo. | Durante: "Ingressos esgotados" sem formulário, e a compra volta com "Ingressos esgotados"; depois: o formulário reaparece |
| C06 | AC-F04-2 | Como `n`, compre com `cardNumber` `123` e depois com `4000 0000 0000 0001`. | O primeiro volta com aviso de cartão e não cria ingresso; o segundo é aceito |
| C07 | AC-F04-4 | Como `n`, compre com 0002 e espere 5 s. Depois, no banco, ponha outros dois ingressos de `n` em `cancelled` e `refunded`. Abra "Meus ingressos". | Aparecem os rótulos "recusado", "cancelado" e "estornado" |
