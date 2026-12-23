# F02 — Spec: Eventos do organizador

## Decisões
- **Estados do evento:** `draft → published → cancelled`. "À venda" é exatamente `published`. Publicar é um `UPDATE` com `status = 'draft'` no `WHERE`.
- **Vagas em um só lugar:** `seats.ts` define a contagem de ocupadas (`pending` + `confirmed`) como fragmento SQL e a conta de disponíveis como função. Toda feature lê daqui.
- **Edição sob trava:** `updateEvent` trava a linha do evento, conta as ocupadas e só então grava. É a mesma trava da compra (F03), então uma venda não passa no meio da redução de lotação.
- **Dono:** leitura e escrita conferem o `organizer_id`. Evento alheio e inexistente dão a mesma resposta 404, sem revelar qual é o caso.
- **Data e hora:** o campo `datetime-local` é lido como horário de Brasília (UTC−3, sem horário de verão). Datas que não existem, como 31/02, são rejeitadas.
- **Preço:** aceita `100`, `100,00`, `100.00` e `1.000,00`; é guardado em centavos inteiros.
- **Limites técnicos:** o brief não define teto. O único limite é o do inteiro de 32 bits do banco: 2.147.483.647 lugares e R$ 21.474.836,47.
- **Erro de formulário:** volta com um código fixo e com os valores digitados, para não obrigar a redigitar.
- **Página de gestão por seções:** cada seção é um componente em arquivo próprio. Check-in, cancelamento e painel entram como novos arquivos, com pouco conflito.

## Interfaces providas
| Módulo | O que oferece |
|---|---|
| `#server/events.ts` | `createEvent`, `updateEvent`, `publishEvent`, `findOwnedEvent`, `listOwnedEvents`, `listEventsOnSale`, `findEventOnSale`, `lockEvent` |
| `#server/seats.ts` | `OCCUPIED_SEATS` (fragmento SQL), `availableSeats` |
| `#server/format.ts` | `formatPrice`, `formatDateTime`, `toBrasiliaIso`, leitura de data e preço |

| Rota | Método | Resultado |
|---|---|---|
| `/organizador` | GET | lista dos próprios eventos |
| `/organizador/eventos/novo` | GET | formulário |
| `/organizador/eventos` | POST `name`, `startsAt`, `venue`, `capacity`, `price` | 303 para a gestão, ou de volta com `erro` |
| `/organizador/eventos/{id}` | GET | gestão, ou 404 |
| `/organizador/eventos/{id}/editar` | POST, mesmos campos | 303 para a gestão com `ok` ou `erro`, ou 404 |
| `/organizador/eventos/{id}/publicar` | POST | 303 para a gestão com `ok` ou `erro`, ou 404 |
