# F08 — Contrato

Pré-requisitos: [preparação comum](../../contract-env.md), com F07 integrada na branch. Leia o painel com `get a /organizador/eventos/{id} | visible`. Sessões: `a`, `b`, `p`.

| Item | Critérios | Verificação | Resultado esperado |
|---|---|---|---|
| C01 | AC-F08-1, AC-F08-2 | Crie um evento de lotação 2 e abra a gestão. | Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 2, Receita R$ 0,00, Estornados 0 |
| C02 | AC-F08-1, XF-F08-F03-1 | Publique a 100,00. Compre com 0001 na vitrine como `p`; pela API, com 0002 e, depois de 5 s, com 0001. Mude o preço para 150,00 e a lotação para 3; compre pela API com 0001 e espere confirmar. | Confirmados 3, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 350,00, Estornados 0 |
| C03 | AC-F08-1 | Aumente a lotação para 4 e compre com 0003; leia antes de 30 s. | Pendentes 1, Vagas disponíveis 0 e Receita ainda R$ 350,00 |
| C04 | XF-F08-F06-1 | Faça o check-in de um ingresso confirmado, duas vezes. | Check-ins 1 e Confirmados 3 |
| C05 | XF-F08-F02-1 | Mude a lotação para 10 e o preço para 20,00. | Vagas disponíveis aumentam em 6; a Receita não muda |
| C06 | AC-F08-3 | Abra a gestão como B, `p` e `anon`. | 404 para B e redirecionamento para os outros, sem número algum do evento |
| C07 | XF-F08-F07-1 | Evento novo de lotação 5 e preço 50,00: compre com 0003 e 0001; faça o check-in do confirmado; cancele antes de 30 s; leia já e de novo após 45 s. | Nas duas leituras: Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 0,00, Estornados 1 |
| C08 | AC-F08-1 | Compare os seis números dos eventos acima com `sql "select status, count(*), sum(price_cents), count(checked_in_at) from tickets where event_id = '…' group by 1"`. | Batem com as definições de R12 |
