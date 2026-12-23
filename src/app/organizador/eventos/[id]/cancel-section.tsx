import type { Event } from "#server/events.ts";

export function CancelSection({ event }: { event: Event }) {
  if (event.status !== "published") return null;
  return (
    <section>
      <h2>Cancelar evento</h2>
      <p>
        O evento sai da vitrine e não vende mais. Ingressos confirmados são estornados e pendentes são
        cancelados.
      </p>
      <form action={`/organizador/eventos/${event.id}/cancelar`} method="post" className="stack">
        <label className="check">
          <input type="checkbox" required />
          Entendo que o cancelamento não pode ser desfeito
        </label>
        <button type="submit" className="danger">
          Cancelar evento
        </button>
      </form>
    </section>
  );
}
