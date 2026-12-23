import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "#server/auth.ts";
import { type Event, findEventOnSale } from "#server/events.ts";
import { formatDateTime, formatPrice } from "#server/format.ts";
import { availableSeats } from "#server/seats.ts";
import type { User } from "#server/users.ts";
import { Message, type PageProps } from "../../message.tsx";

const ERRORS = {
  sold_out: "Ingressos esgotados",
  invalid_request: "Informe um cartão com 16 dígitos",
};

export default async function EventPage({ params, searchParams }: PageProps<{ id: string }>) {
  const event = await findEventOnSale((await params).id);
  if (!event) notFound();
  return (
    <>
      <h1>{event.name}</h1>
      <Message search={await searchParams} name="erro" texts={ERRORS} />
      <p>
        {formatDateTime(event.startsAt)} · {event.venue} · {formatPrice(event.priceCents)}
      </p>
      <section>
        <h2>Comprar ingresso</h2>
        <Purchase event={event} user={await currentUser()} />
      </section>
    </>
  );
}

function Purchase({ event, user }: { event: Event; user: User | null }) {
  const seats = availableSeats(event);
  if (seats < 1) return <p>Ingressos esgotados</p>;
  return (
    <>
      <p>{`Vagas disponíveis: ${seats}`}</p>
      <PurchaseByRole eventId={event.id} user={user} />
    </>
  );
}

function PurchaseByRole({ eventId, user }: { eventId: string; user: User | null }) {
  if (!user) {
    return (
      <p>
        <Link href="/entrar">Entre na sua conta</Link> para comprar.
      </p>
    );
  }
  if (user.role === "organizer") return <p>Contas de organizador não compram ingressos.</p>;
  return (
    <form action={`/eventos/${eventId}/comprar`} method="post" className="stack">
      <label>
        Número do cartão (16 dígitos)
        <input name="cardNumber" inputMode="numeric" required autoComplete="cc-number" />
      </label>
      <button type="submit">Comprar</button>
    </form>
  );
}
