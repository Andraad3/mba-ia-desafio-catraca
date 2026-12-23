import { type Db, query, withTransaction } from "#server/db.ts";
import { parseLocalDateTime, parsePriceCents } from "#server/format.ts";
import { newId } from "#server/ids.ts";
import { OCCUPIED_SEATS } from "#server/seats.ts";

export type EventStatus = "draft" | "published" | "cancelled";
export type Event = {
  id: string;
  name: string;
  startsAt: Date;
  venue: string;
  capacity: number;
  priceCents: number;
  status: EventStatus;
  occupied: number;
};

export const EVENT_FIELDS = ["name", "startsAt", "venue", "capacity", "price"] as const;
export type EventForm = Record<(typeof EVENT_FIELDS)[number], string>;
export type EventFormError = "nome" | "local" | "data" | "data_passada" | "lotacao" | "preco";
type EventData = Pick<Event, "name" | "startsAt" | "venue" | "capacity" | "priceCents">;

/** Maior valor que cabe nas colunas `integer` de lotação e preço. O brief não define teto. */
const MAX_INTEGER = 2_147_483_647;

const COLUMNS = `e.id, e.name, e.starts_at AS "startsAt", e.venue, e.capacity,
  e.price_cents AS "priceCents", e.status, ${OCCUPIED_SEATS} AS occupied`;

export function parseEventForm(form: EventForm, now = new Date()): EventData | { error: EventFormError } {
  const name = form.name.trim();
  const venue = form.venue.trim();
  const startsAt = parseLocalDateTime(form.startsAt);
  const capacity = /^\d+$/.test(form.capacity.trim()) ? Number(form.capacity) : 0;
  const priceCents = parsePriceCents(form.price);

  if (!name || name.length > 200) return { error: "nome" };
  if (!startsAt) return { error: "data" };
  if (startsAt <= now) return { error: "data_passada" };
  if (!venue || venue.length > 200) return { error: "local" };
  if (capacity < 1 || capacity > MAX_INTEGER) return { error: "lotacao" };
  if (!priceCents || priceCents > MAX_INTEGER) return { error: "preco" };
  return { name, startsAt, venue, capacity, priceCents };
}

export async function createEvent(
  organizerId: string,
  form: EventForm,
): Promise<{ id: string } | { error: EventFormError }> {
  const data = parseEventForm(form);
  if ("error" in data) return data;
  const id = newId("evt");
  await query(
    `INSERT INTO events (id, organizer_id, name, starts_at, venue, capacity, price_cents)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [id, organizerId, data.name, data.startsAt, data.venue, data.capacity, data.priceCents],
  );
  return { id };
}

export async function findOwnedEvent(organizerId: string, eventId: string): Promise<Event | null> {
  const [event] = await query<Event>(
    `SELECT ${COLUMNS} FROM events e WHERE e.id = $1 AND e.organizer_id = $2`,
    [eventId, organizerId],
  );
  return event ?? null;
}

export function listOwnedEvents(organizerId: string): Promise<Event[]> {
  return query<Event>(
    `SELECT ${COLUMNS} FROM events e WHERE e.organizer_id = $1 ORDER BY e.starts_at, e.id`,
    [organizerId],
  );
}

export function listEventsOnSale(): Promise<Event[]> {
  return query<Event>(
    `SELECT ${COLUMNS} FROM events e WHERE e.status = 'published' ORDER BY e.starts_at, e.id`,
  );
}

export async function findEventOnSale(eventId: string): Promise<Event | null> {
  const [event] = await query<Event>(
    `SELECT ${COLUMNS} FROM events e WHERE e.id = $1 AND e.status = 'published'`,
    [eventId],
  );
  return event ?? null;
}

/**
 * Trava o evento e só depois lê o estado atual, com as vagas ocupadas. Compra, edição, check-in e
 * cancelamento passam por aqui antes de tocar em ingressos, então acontecem um de cada vez por evento.
 */
export async function lockEvent(
  tx: Db,
  eventId: string,
  organizerId?: string,
): Promise<(Event & { organizerId: string }) | null> {
  if (eventId.includes("\0")) return null;
  await tx.query("SELECT 1 FROM events WHERE id = $1 FOR UPDATE", [eventId]);
  // Consulta separada: a contagem precisa de um retrato do banco tirado depois de obter a trava.
  const { rows } = await tx.query<Event & { organizerId: string }>(
    `SELECT ${COLUMNS}, e.organizer_id AS "organizerId" FROM events e WHERE e.id = $1`,
    [eventId],
  );
  const event = rows[0];
  return event && (organizerId === undefined || event.organizerId === organizerId) ? event : null;
}

export type UpdateEventError = EventFormError | "nao_encontrado" | "cancelado" | "lotacao_ocupada";

export function updateEvent(
  organizerId: string,
  eventId: string,
  form: EventForm,
): Promise<{ error: UpdateEventError } | null> {
  return withTransaction(async (tx) => {
    const event = await lockEvent(tx, eventId, organizerId);
    if (!event) return { error: "nao_encontrado" };
    if (event.status === "cancelled") return { error: "cancelado" };
    const data = parseEventForm(form);
    if ("error" in data) return data;
    if (data.capacity < event.occupied) return { error: "lotacao_ocupada" };
    await tx.query(
      "UPDATE events SET name = $2, starts_at = $3, venue = $4, capacity = $5, price_cents = $6 WHERE id = $1",
      [eventId, data.name, data.startsAt, data.venue, data.capacity, data.priceCents],
    );
    return null;
  });
}

export async function publishEvent(
  organizerId: string,
  eventId: string,
): Promise<{ error: "nao_encontrado" | "cancelado" | "ja_publicado" } | null> {
  const published = await query(
    `UPDATE events SET status = 'published'
     WHERE id = $1 AND organizer_id = $2 AND status = 'draft' RETURNING id`,
    [eventId, organizerId],
  );
  if (published.length > 0) return null;
  const event = await findOwnedEvent(organizerId, eventId);
  if (!event) return { error: "nao_encontrado" };
  return { error: event.status === "cancelled" ? "cancelado" : "ja_publicado" };
}
