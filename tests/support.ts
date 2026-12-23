import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { query } from "#server/db.ts";
import { createEvent, type EventForm, publishEvent } from "#server/events.ts";
import { toLocalInput } from "#server/format.ts";
import { processDueResponses } from "#server/gateway.ts";
import { newId } from "#server/ids.ts";
import type { Role } from "#server/users.ts";

const DAY = 24 * 60 * 60 * 1000;
export const inDays = (days: number) => toLocalInput(new Date(Date.now() + days * DAY));

export async function newUser(role: Role = "organizer") {
  const user = { id: newId("usr"), email: `${randomUUID()}@example.com` };
  await query("INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, 'Teste', $2, 'x', $3)", [
    user.id,
    user.email,
    role,
  ]);
  return user;
}

export const eventForm = (changes: Partial<EventForm> = {}): EventForm => ({
  name: "Jazz no Porão",
  startsAt: inDays(30),
  venue: "Bar do Teste",
  capacity: "5",
  price: "100,00",
  ...changes,
});

export async function newDraft(organizerId: string, changes: Partial<EventForm> = {}): Promise<string> {
  const result = await createEvent(organizerId, eventForm(changes));
  assert.ok("id" in result);
  return result.id;
}

export async function newPublished(organizerId: string, changes: Partial<EventForm> = {}): Promise<string> {
  const id = await newDraft(organizerId, changes);
  assert.equal(await publishEvent(organizerId, id), null);
  return id;
}

export const card = (ending: string) => `400000000000${ending}`;

export async function statusOf(ticketId: string): Promise<string | undefined> {
  return (await query("SELECT status FROM tickets WHERE id = $1", [ticketId]))[0]?.status;
}

/** Antecipa a resposta agendada do gateway para agora e a processa. */
export async function gatewayAnswers(ticketId: string): Promise<void> {
  await query("UPDATE gateway_responses SET respond_at = now() WHERE ticket_id = $1", [ticketId]);
  await processDueResponses();
}
