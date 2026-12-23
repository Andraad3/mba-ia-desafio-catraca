import { requirePageRole } from "#server/auth.ts";
import { Message, type PageProps } from "../../../message.tsx";
import { EVENT_ERRORS, EventFormFields, submittedValues } from "../event-form.tsx";

export default async function NewEventPage({ searchParams }: PageProps) {
  await requirePageRole("organizer");
  const search = await searchParams;
  return (
    <>
      <h1>Novo evento</h1>
      <Message search={search} name="erro" texts={EVENT_ERRORS} />
      <form action="/organizador/eventos" method="post" className="stack">
        <EventFormFields values={submittedValues(search)} />
        <button type="submit">Criar evento</button>
      </form>
    </>
  );
}
