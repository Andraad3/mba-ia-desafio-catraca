# PRD — Catraca

## 1. Resumo

A Catraca vende ingressos para eventos pequenos (shows em bar, workshops, meetups) pela própria vitrine e por parceiros via API. O organizador cria e opera os eventos, faz o check-in na porta e acompanha um painel.

A primeira tentativa falhou no encontro das features: evento cancelado deixava gente entrar, estorno entrava na receita e um show de 100 lugares vendeu 112 ingressos. Por isso este PRD dá aos critérios que atravessam features (`XF-…`) o mesmo peso dos critérios de cada feature.

Fonte de verdade do comportamento: [`brief.md`](brief.md), regras R01 a R13.

## 2. Usuários

| Quem | Como entra | O que faz |
|---|---|---|
| Visitante | sem login | vê a vitrine |
| Participante | cria a própria conta | compra e vê os próprios ingressos |
| Organizador | conta criada pela seed | cria e opera os próprios eventos |
| Parceiro | chave de API | lista eventos, compra e consulta ingressos |

## 3. Vocabulário compartilhado

Toda feature usa estes termos com este significado. Cada conceito tem um único dono no código.

| Conceito | Definição | Dono |
|---|---|---|
| Evento à venda | publicado e não cancelado | F02 |
| Vagas ocupadas | ingressos `pending` + `confirmed` | F02 |
| Vagas disponíveis | lotação − ocupadas; zero em evento cancelado | F02 |
| Valor pago | preço do evento gravado no ingresso no momento da compra | F03 |
| Status do ingresso | `pending`, `confirmed`, `declined`, `cancelled`, `refunded` | F03 |
| Check-in | marca à parte (`checkedIn`), não é status | F06 |

Transições permitidas do ingresso (nenhuma outra existe):

```text
pending   → confirmed   gateway aprovou        (F03)
pending   → declined    gateway recusou        (F03)
pending   → cancelled   evento cancelado       (F07)
confirmed → refunded    evento cancelado       (F07)
```

## 4. Features

### F01 — Fundação, harness e contas
Ambiente em Docker, schema do banco, seed, gates, contas, sessão e proteção da área de organizador.
- **Provê:** ambiente (`up`, `down`, `gates`, seed); schema e acesso ao banco; sessão do usuário com papel; proteção de página e rota por papel; layout comum.
- **Consome:** nada.

### F02 — Eventos do organizador
Criar, editar, publicar e listar eventos, com página de gestão em endereço próprio.
- **Provê:** evento e seu ciclo de vida; consulta de eventos à venda; cálculo de vagas ocupadas e disponíveis; página de gestão extensível por seções; busca de evento restrita ao dono.
- **Consome:** F01 (sessão de organizador, proteção, banco).

### F03 — Motor de compra e gateway
Uma única operação de compra para todos os canais, que não vende além da lotação, e a resposta assíncrona do gateway simulado.
- **Provê:** operação de compra com erros `invalid_request`, `event_not_available` e `sold_out`; ingresso com código único e valor pago; mudança de status pela resposta do gateway.
- **Consome:** F02 (evento à venda, preço vigente, lotação e vagas).

### F04 — Vitrine e Meus ingressos
Lista pública, página do evento com compra e a lista de ingressos do participante.
- **Provê:** vitrine; compra pelo participante; "Meus ingressos".
- **Consome:** F01 (sessão de participante), F02 (eventos à venda e vagas), F03 (compra e status).

### F05 — API de parceiros
As três rotas do contrato fixo, autenticadas por chave.
- **Provê:** listagem, compra e consulta de ingresso por HTTP.
- **Consome:** F02 (eventos à venda e vagas), F03 (compra e status).

### F06 — Check-in
Validação de código na página de gestão.
- **Provê:** a marca de check-in no ingresso; a mensagem de cada situação.
- **Consome:** F02 (página de gestão, dono do evento), F03 (ingresso, código e status).

### F07 — Cancelamento
Cancelamento irreversível, com estorno dos confirmados e cancelamento dos pendentes.
- **Provê:** evento cancelado; ingressos `refunded` e `cancelled`.
- **Consome:** F02 (evento publicado e página de gestão), F03 (ingressos e gateway), F04 (vitrine), F05 (API), F06 (check-in).

### F08 — Painel do evento
Os seis números do evento na página de gestão.
- **Provê:** painel.
- **Consome:** F02 (página de gestão e vagas), F03 (ingressos e valor pago), F06 (marca de check-in).

## 5. Grafo de dependências

| Feature | Depende de |
|---|---|
| F01 | — |
| F02 | F01 |
| F03 | F02 |
| F04 | F01, F02, F03 |
| F05 | F02, F03 |
| F06 | F02, F03 |
| F07 | F02, F03, F04, F05, F06 |
| F08 | F02, F03, F06 |

```mermaid
graph LR
  F01 --> F02 --> F03
  F01 --> F04
  F02 --> F04
  F03 --> F04
  F02 --> F05
  F03 --> F05
  F02 --> F06
  F03 --> F06
  F02 --> F07
  F03 --> F07
  F04 --> F07
  F05 --> F07
  F06 --> F07
  F02 --> F08
  F03 --> F08
  F06 --> F08
```

## 6. Waves

| Wave | Features | Execução |
|---|---|---|
| 1 | F01 | sequencial |
| 2 | F02 | sequencial |
| 3 | F03 | sequencial |
| 4 | F04, F05, F06 | paralela |
| 5 | F07, F08 | paralela |

F07 e F08 não dependem uma da outra: o painel lê o status `refunded`, que já existe no schema de F01. Mas elas se encontram no produto (R11 com R12), então há um critério de encontro, `XF-F08-F07-1`. F07 é integrada primeiro e a avaliação de F08 roda com F07 dentro.

## 7. Critérios de aceite por feature

### F01
- **AC-F01-1** Em um clone limpo, um comando sobe o produto com a seed carregada, em modo simulado e sem chave de pagamento.
- **AC-F01-2** Um comando derruba tudo o que a subida iniciou, e subir de novo funciona, com as credenciais da seed válidas.
- **AC-F01-3** Um comando roda os gates, com testes automatizados, e termina com código 0; um teste quebrado faz o comando falhar.
- **AC-F01-4** A seed cria dois organizadores e um participante e pode rodar de novo sem erro e sem duplicar contas.
- **AC-F01-5** O visitante cria conta de participante com nome, e-mail e senha, entra e sai; e-mail repetido e senha errada são rejeitados.
- **AC-F01-6** O cadastro nunca cria organizador, e visitante e participante não acessam a área de organizador (R13).

### F02
- **AC-F02-1** O organizador cria evento com nome, data e hora, local, lotação e preço; lotação menor que 1 ou não inteira, preço zero e campo vazio são rejeitados (R01).
- **AC-F02-2** Data de início no passado é rejeitada ao criar e ao editar (R01).
- **AC-F02-3** Todo evento nasce como rascunho, e só o publicado conta como à venda (R02).
- **AC-F02-4** O organizador edita nome, data, local, lotação e preço do próprio evento, inclusive depois de publicado (R03).
- **AC-F02-5** Cada evento tem uma página de gestão com endereço próprio, onde o organizador edita e publica (R04).
- **AC-F02-6** A lista mostra só os eventos do organizador logado, e o endereço da gestão de evento alheio não exibe nem altera dado algum (R13).

### F03
- **AC-F03-1** A compra é de um ingresso, nasce `pending` e responde sem esperar o gateway (R06).
- **AC-F03-2** Vagas ocupadas são pendentes mais confirmados: a compra pendente já ocupa vaga (R05).
- **AC-F03-3** Sem vaga, a compra é recusada com `sold_out` (R07).
- **AC-F03-4** Em cinco rodadas de 30 compras simultâneas, cada uma em evento novo com lotação 5, exatamente 5 são aceitas (R07).
- **AC-F03-5** Finais 0001 e 0002 respondem entre 2 e 5 segundos (aprovado e recusado), 0003 e 0004 entre 30 e 40 (aprovado e recusado), e qualquer outro final é recusado entre 2 e 5; a recusa libera a vaga (R08).
- **AC-F03-6** Cartão sem 16 dígitos é rejeitado antes de criar o ingresso (R06).
- **AC-F03-7** Cada ingresso tem código único (R09).
- **AC-F03-8** A resposta do gateway agendada sobrevive ao reinício da aplicação (R08).

### F04
- **AC-F04-1** A vitrine, sem login, lista os eventos à venda com nome, data, local, preço e vagas, e não mostra rascunho (R02).
- **AC-F04-2** O participante logado compra um ingresso na página do evento; visitante é levado ao login e organizador não compra (R06).
- **AC-F04-3** Sem vaga, a página exibe "Ingressos esgotados" no lugar da compra e como resposta a uma tentativa (R07).
- **AC-F04-4** "Meus ingressos" mostra evento, status pelo rótulo do brief e código dos ingressos do participante logado, e só deles (R09).

### F05
- **AC-F05-1** Sem chave ou com chave inválida, as três rotas respondem 401 `{"error":"unauthorized"}`.
- **AC-F05-2** `GET /api/partner/events` responde 200 com `id`, `name`, `startsAt`, `priceCents` e `availableSeats` dos eventos à venda (R02, R05).
- **AC-F05-3** A compra válida responde 202 com `ticketId`, `code` e `status` `pending` (R06).
- **AC-F05-4** Os erros da compra seguem a ordem 422 `invalid_request`, 404 `event_not_available`, 409 `sold_out` (R07).
- **AC-F05-5** `GET /api/partner/tickets/{ticketId}` responde 200 com `ticketId`, `code`, `eventId`, `status` e `checkedIn`, ou 404 `ticket_not_found` (R09).

### F06
- **AC-F06-1** Código inexistente ou de outro evento resulta em "Ingresso inválido para este evento" (R10).
- **AC-F06-2** Ingresso não confirmado resulta em "Ingresso não confirmado" (R10).
- **AC-F06-3** Ingresso confirmado resulta em "Entrada liberada" e, na segunda vez, em "Ingresso já utilizado"; em validações simultâneas do mesmo código, só uma libera (R10).
- **AC-F06-4** Só o dono do evento faz o check-in (R13).

### F07
- **AC-F07-1** O organizador cancela um evento publicado seu; rascunho e evento já cancelado não podem ser cancelados (R11).
- **AC-F07-2** Em até 10 segundos os confirmados ficam `refunded` e os pendentes `cancelled`; os recusados não mudam (R11).
- **AC-F07-3** Evento cancelado não pode ser editado nem republicado, pela página ou por requisição direta (R04, R11).
- **AC-F07-4** Só o dono cancela o evento (R13).

### F08
- **AC-F08-1** A página de gestão mostra Confirmados, Pendentes, Check-ins, Vagas disponíveis, Receita e Estornados conforme as definições do brief (R12).
- **AC-F08-2** Evento sem vendas mostra zeros, Receita R$ 0,00 e Vagas disponíveis igual à lotação (R05, R12).
- **AC-F08-3** O painel não aparece para quem não é dono do evento (R13).

## 8. Critérios cross-feature

O nome é `XF-<consome>-<provê>-<n>`. Toda aresta do grafo tem pelo menos um.

- **XF-F02-F01-1** A sessão do organizador A da seed abre a área e cria evento em nome de A; organizador B, participante e visitante não veem o evento de A pelo endereço direto (R13).
- **XF-F03-F02-1** O mesmo evento recusa a compra enquanto rascunho e aceita depois de publicado pelo organizador (R02).
- **XF-F03-F02-2** Com ingressos vendidos, reduzir a lotação abaixo das vagas ocupadas é rejeitado e aumentar é aceito; mudar o preço só afeta as compras seguintes (R03, R05).
- **XF-F04-F01-1** Uma conta recém-criada compra na vitrine, e o ingresso aparece em "Meus ingressos" dela e não no de outro participante (R09).
- **XF-F04-F02-1** Evento criado pelo organizador não aparece na vitrine como rascunho e aparece depois de publicado, com os dados informados (R02).
- **XF-F04-F03-1** Compra na vitrine com final 0001 aparece pendente em "Meus ingressos" e, em até 5 segundos, confirmada, com o código (R06, R08, R09).
- **XF-F04-F03-2** Um pendente que ocupa a última vaga faz a vitrine exibir "Ingressos esgotados", e a recusa faz a venda voltar (R05, R07, R08).
- **XF-F05-F02-1** Evento publicado pelo organizador aparece na listagem da API com o preço e a lotação definidos; rascunho não aparece (R02, R05).
- **XF-F05-F03-1** Compra pela API com final 0004 zera `availableSeats` de uma vaga única e, após a recusa, `availableSeats` volta a 1 (R05, R08).
- **XF-F05-F03-2** Em duas rodadas, 30 compras simultâneas por HTTP em evento novo com lotação 5 dão 5 respostas 202 e 25 respostas 409 (R07).
- **XF-F06-F02-1** O check-in fica na página de gestão do evento e rejeita ingresso confirmado de evento de outro organizador (R04, R10).
- **XF-F06-F03-1** O código gerado na compra, de qualquer canal, é aceito no check-in depois da aprovação e recusado enquanto pendente ou recusado (R09, R10).
- **XF-F07-F02-1** Depois do cancelamento, a gestão não oferece edição nem publicação, e as vagas disponíveis são zero (R05, R11).
- **XF-F07-F03-1** Resposta do gateway que chega depois do cancelamento não muda o ingresso cancelado nem o estornado (R11).
- **XF-F07-F04-1** Evento cancelado sai da vitrine, não aceita compra pela vitrine, e "Meus ingressos" mostra "estornado" ou "cancelado" (R02, R11).
- **XF-F07-F05-1** Evento cancelado sai da listagem da API, e a compra responde 404 `event_not_available`; a consulta mostra `refunded` e `cancelled` (R11).
- **XF-F07-F06-1** O código de um ingresso que estava confirmado não libera entrada em evento cancelado: a gestão mostra "Evento cancelado" (R10, R11).
- **XF-F08-F02-1** Mudar a lotação na gestão muda Vagas disponíveis no painel, e a mudança de preço não altera a Receita já apurada (R03, R12).
- **XF-F08-F03-1** Com vendas da vitrine e da API a preços diferentes e uma recusada, Receita soma o valor pago de cada confirmada e a recusada não conta em número algum (R03, R12).
- **XF-F08-F06-1** Um check-in liberado soma 1 em Check-ins e não altera Confirmados (R12).
- **XF-F08-F07-1** Cancelado um evento com um confirmado e um pendente, o painel mostra Confirmados 0, Pendentes 0, Check-ins 0, Vagas disponíveis 0, Receita R$ 0,00 e Estornados 1 (R11, R12).

## 9. Fora de escopo

- Deploy e qualquer ambiente além do local.
- Gateway de pagamento real, e-mail e notificações.
- App mobile e qualidade visual.
- Cadastro de organizador pelo produto.
- Mais de um ingresso por compra, mapa de assentos, cancelamento ou transferência pelo participante.
- Atualização em tempo real: recarregar a página basta.
- Recuperação de senha e edição de perfil.
- Desfazer check-in.
- Escolha de fuso horário: tudo em horário de Brasília.
