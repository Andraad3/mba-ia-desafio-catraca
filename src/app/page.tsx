import Link from "next/link";
import { listEventsOnSale } from "#server/events.ts";
import { formatDateTime, formatPrice } from "#server/format.ts";
import { availableSeats } from "#server/seats.ts";
import { Message, type PageProps } from "./message.tsx";

const ERRORS = { event_not_available: "Este evento não está mais à venda" };

export default async function StorefrontPage({ searchParams }: PageProps) {
  const events = await listEventsOnSale();
  return (
    <>
      <h1>Eventos</h1>
      <Message search={await searchParams} name="erro" texts={ERRORS} />
      {events.length === 0 && <p>Nenhum evento à venda no momento.</p>}
      {events.map((event) => {
        const seats = availableSeats(event);
        return (
          <article key={event.id} className="card">
            <h2>
              <Link href={`/eventos/${event.id}`}>{event.name}</Link>
            </h2>
            <p>
              {formatDateTime(event.startsAt)} · {event.venue} · {formatPrice(event.priceCents)}
            </p>
            <p>{seats > 0 ? `Vagas disponíveis: ${seats}` : "Ingressos esgotados"}</p>
          </article>
        );
      })}
    </>
  );
}
