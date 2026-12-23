import Link from "next/link";
import { notFound } from "next/navigation";
import { currentUser } from "#server/auth.ts";
import { type Event, findEventOnSale } from "#server/events.ts";
import { formatDateTime, formatPrice } from "#server/format.ts";
import { availableSeats } from "#server/seats.ts";
import type { User } from "#server/users.ts";
import type { PageProps } from "../../message.tsx";

export default async function EventPage({ params }: PageProps<{ id: string }>) {
  const event = await findEventOnSale((await params).id);
  if (!event) notFound();
  return (
    <>
      <h1>{event.name}</h1>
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
      <PurchaseByRole user={user} />
    </>
  );
}

function PurchaseByRole({ user }: { user: User | null }) {
  if (!user) {
    return (
      <p>
        <Link href="/entrar">Entre na sua conta</Link> para comprar.
      </p>
    );
  }
  if (user.role === "organizer") return <p>Contas de organizador não compram ingressos.</p>;
  return null;
}
