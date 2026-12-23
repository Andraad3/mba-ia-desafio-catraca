import { notFound } from "next/navigation";
import { requirePageRole } from "#server/auth.ts";
import { findOwnedEvent } from "#server/events.ts";
import { formatDateTime, formatPrice } from "#server/format.ts";
import { Message, type PageProps } from "../../../message.tsx";
import { EVENT_STATUS } from "../../status.ts";
import { EVENT_ERRORS } from "../event-form.tsx";
import { CancelSection } from "./cancel-section.tsx";
import { CheckInSection } from "./checkin-section.tsx";
import { DashboardSection } from "./dashboard-section.tsx";
import { EditSection } from "./edit-section.tsx";
import { PublishSection } from "./publish-section.tsx";

const SUCCESS = { salvo: "Evento salvo", publicado: "Evento publicado", cancelado: "Cancelamento concluído" };

export default async function ManageEventPage({ params, searchParams }: PageProps<{ id: string }>) {
  const user = await requirePageRole("organizer");
  const event = await findOwnedEvent(user.id, (await params).id);
  if (!event) notFound();
  const search = await searchParams;
  return (
    <>
      <h1>{event.name}</h1>
      <Message search={search} name="erro" texts={EVENT_ERRORS} />
      <Message search={search} name="ok" texts={SUCCESS} kind="ok" />
      <p>
        {EVENT_STATUS[event.status]} · {formatDateTime(event.startsAt)} · {event.venue} · Lotação{" "}
        {event.capacity} · {formatPrice(event.priceCents)}
      </p>
      <p>À venda: {event.status === "published" ? "Sim" : "Não"}</p>
      <DashboardSection organizerId={user.id} eventId={event.id} />
      <PublishSection event={event} />
      <CheckInSection event={event} search={search} />
      <EditSection event={event} search={search} />
      <CancelSection event={event} />
    </>
  );
}
