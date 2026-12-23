import Link from "next/link";
import { requirePageRole } from "#server/auth.ts";
import { listOwnedEvents } from "#server/events.ts";
import { formatDateTime, formatPrice } from "#server/format.ts";
import { EVENT_STATUS } from "./status.ts";

export default async function OrganizerPage() {
  const user = await requirePageRole("organizer");
  const events = await listOwnedEvents(user.id);
  return (
    <>
      <h1>Meus eventos</h1>
      <p>
        <Link href="/organizador/eventos/novo">Criar evento</Link>
      </p>
      {events.length === 0 ? (
        <p>Você ainda não criou eventos.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Evento</th>
              <th>Início</th>
              <th>Preço</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event.id}>
                <td>
                  <Link href={`/organizador/eventos/${event.id}`}>{event.name}</Link>
                </td>
                <td>{formatDateTime(event.startsAt)}</td>
                <td>{formatPrice(event.priceCents)}</td>
                <td>{EVENT_STATUS[event.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
