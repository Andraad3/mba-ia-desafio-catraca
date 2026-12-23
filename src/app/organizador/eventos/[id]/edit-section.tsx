import type { Event } from "#server/events.ts";
import { toLocalInput, toPriceInput } from "#server/format.ts";
import { EventFormFields, submittedValues } from "../event-form.tsx";

type Search = Record<string, string | string[] | undefined>;

export function EditSection({ event, search }: { event: Event; search: Search }) {
  if (event.status === "cancelled") return null;
  const saved = {
    name: event.name,
    startsAt: toLocalInput(event.startsAt),
    venue: event.venue,
    capacity: String(event.capacity),
    price: toPriceInput(event.priceCents),
  };
  const submitted = submittedValues(search);
  return (
    <section>
      <h2>Editar</h2>
      <form action={`/organizador/eventos/${event.id}/editar`} method="post" className="stack">
        <EventFormFields values={submitted.name === undefined ? saved : submitted} />
        <button type="submit">Salvar</button>
      </form>
    </section>
  );
}
