import assert from "node:assert/strict";
import { after, test } from "node:test";
import { checkIn } from "#server/checkin.ts";
import { closePool, query } from "#server/db.ts";
import { purchaseTicket } from "#server/purchase.ts";
import { card, gatewayAnswers, newPublished, newUser, statusOf } from "./support.ts";

after(closePool);

async function buy(eventId: string, ending = "0001") {
  const result = await purchaseTicket({ eventId, email: "ana@example.com", cardNumber: card(ending) });
  assert.ok("ticket" in result, JSON.stringify(result));
  return result.ticket;
}

async function buyAnswered(eventId: string, ending?: string) {
  const ticket = await buy(eventId, ending);
  await gatewayAnswers(ticket.id);
  return ticket;
}

async function isCheckedIn(ticketId: string): Promise<boolean> {
  const [row] = await query("SELECT checked_in_at FROM tickets WHERE id = $1", [ticketId]);
  assert.ok(row);
  return row.checked_in_at !== null;
}

test("R10: pendente não entra; confirmado entra uma vez e continua confirmado", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const ticket = await buy(eventId);
  assert.equal(await checkIn(organizer.id, eventId, ticket.code), "nao_confirmado");
  assert.equal(await isCheckedIn(ticket.id), false);
  await gatewayAnswers(ticket.id);
  assert.equal(await checkIn(organizer.id, eventId, ` ${ticket.code.toLowerCase()} `), "liberada");
  assert.equal(await checkIn(organizer.id, eventId, ticket.code), "ja_utilizado");
  assert.equal(await isCheckedIn(ticket.id), true);
  assert.equal(await statusOf(ticket.id), "confirmed");
});

test("R10: recusado não entra", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const ticket = await buyAnswered(eventId, "0002");
  assert.equal(await checkIn(organizer.id, eventId, ticket.code), "nao_confirmado");
});

test("R10: código inexistente, vazio ou de outro evento é inválido", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const other = await buyAnswered(await newPublished((await newUser()).id));
  for (const code of ["ZZZZZZZZ", "", "  ", other.code]) {
    assert.equal(await checkIn(organizer.id, eventId, code), "invalido", code);
  }
  assert.equal(await isCheckedIn(other.id), false);
});

test("R10: em evento cancelado, inválido vem antes de cancelado, e cancelado antes do status", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const used = await buyAnswered(eventId);
  assert.equal(await checkIn(organizer.id, eventId, used.code), "liberada");
  const refunded = await buyAnswered(eventId);
  await query("UPDATE events SET status = 'cancelled' WHERE id = $1", [eventId]);
  await query("UPDATE tickets SET status = 'refunded' WHERE event_id = $1", [eventId]);
  assert.equal(await checkIn(organizer.id, eventId, "ZZZZZZZZ"), "invalido");
  assert.equal(await checkIn(organizer.id, eventId, used.code), "cancelado");
  assert.equal(await checkIn(organizer.id, eventId, refunded.code), "cancelado");
  assert.equal(await isCheckedIn(refunded.id), false);
});

test("R10: de 10 check-ins simultâneos do mesmo código, só um libera", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  for (let round = 0; round < 5; round++) {
    const { code } = await buyAnswered(eventId);
    const results = await Promise.all(Array.from({ length: 10 }, () => checkIn(organizer.id, eventId, code)));
    assert.equal(results.filter((result) => result === "liberada").length, 1);
    assert.equal(results.filter((result) => result === "ja_utilizado").length, 9);
  }
});

test("R13: só o dono do evento faz o check-in", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const ticket = await buyAnswered(eventId);
  assert.equal(await checkIn((await newUser()).id, eventId, ticket.code), null);
  assert.equal(await checkIn(organizer.id, "evt_nao_existe", ticket.code), null);
  assert.equal(await isCheckedIn(ticket.id), false);
});
