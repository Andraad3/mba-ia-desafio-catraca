import type { EventForm } from "#server/events.ts";

export const EVENT_ERRORS = {
  nome: "Informe o nome do evento",
  local: "Informe o local",
  data: "Informe uma data e hora válidas",
  data_passada: "A data de início precisa estar no futuro",
  lotacao: "A lotação precisa ser um número inteiro, no mínimo 1",
  preco: "O preço precisa ser um valor em reais maior que zero",
  lotacao_ocupada: "A lotação não pode ficar menor que as vagas ocupadas",
  cancelado: "Evento cancelado não pode ser alterado",
  nao_publicado: "Só um evento publicado pode ser cancelado",
  ja_publicado: "Este evento já está publicado",
};

/** A validação fica no servidor: o formulário volta com a mensagem e com o que foi digitado. */
export function EventFormFields({ values }: { values: Partial<EventForm> }) {
  return (
    <>
      <label>
        Nome
        <input name="name" required defaultValue={values.name} />
      </label>
      <label>
        Data e hora de início (horário de Brasília)
        <input name="startsAt" type="datetime-local" required defaultValue={values.startsAt} />
      </label>
      <label>
        Local
        <input name="venue" required defaultValue={values.venue} />
      </label>
      <label>
        Lotação
        <input name="capacity" inputMode="numeric" required defaultValue={values.capacity} />
      </label>
      <label>
        Preço (R$)
        <input name="price" inputMode="decimal" required placeholder="100,00" defaultValue={values.price} />
      </label>
    </>
  );
}

/** Valores digitados que voltaram na URL depois de um erro. */
export function submittedValues(search: Record<string, string | string[] | undefined>): Partial<EventForm> {
  const value = (name: keyof EventForm) => {
    const raw = search[name];
    return typeof raw === "string" ? raw : undefined;
  };
  return {
    name: value("name"),
    startsAt: value("startsAt"),
    venue: value("venue"),
    capacity: value("capacity"),
    price: value("price"),
  };
}
