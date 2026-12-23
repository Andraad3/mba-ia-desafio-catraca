import type { Event } from "#server/events.ts";

export function PublishSection({ event }: { event: Event }) {
  if (event.status !== "draft") return null;
  return (
    <section>
      <h2>Publicar</h2>
      <p>Depois de publicado, o evento aparece na vitrine e aceita compras.</p>
      <form action={`/organizador/eventos/${event.id}/publicar`} method="post">
        <button type="submit">Publicar</button>
      </form>
    </section>
  );
}
