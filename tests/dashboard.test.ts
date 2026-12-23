import assert from "node:assert/strict";
import { after, test } from "node:test";
import { checkIn } from "#server/checkin.ts";
import { type Dashboard, getDashboard } from "#server/dashboard.ts";
import { closePool, query } from "#server/db.ts";
import { updateEvent } from "#server/events.ts";
import { purchaseTicket } from "#server/purchase.ts";
import { card, eventForm, gatewayAnswers, newDraft, newPublished, newUser } from "./support.ts";

after(closePool);

const EMPTY: Dashboard = {
  confirmed: 0,
  pending: 0,
  checkedIn: 0,
  availableSeats: 0,
  revenueCents: 0,
  refunded: 0,
};

async function buy(eventId: string, ending = "0001", buyerId?: string) {
  const result = await purchaseTicket({
    eventId,
    email: "ana@example.com",
    cardNumber: card(ending),
    buyerId,
  });
  assert.ok("ticket" in result, JSON.stringify(result));
  return result.ticket;
}

async function buyAnswered(eventId: string, ending?: string, buyerId?: string) {
  const ticket = await buy(eventId, ending, buyerId);
  await gatewayAnswers(ticket.id);
  return ticket;
}

test("R12: evento sem vendas mostra zeros e a lotação inteira disponível", async () => {
  const { id } = await newUser();
  const eventId = await newDraft(id, { capacity: "2" });
  assert.deepEqual(await getDashboard(id, eventId), { ...EMPTY, availableSeats: 2 });
});

test("R12: vendas da vitrine e da API a preços diferentes somam o valor pago; recusada não conta", async () => {
  const { id } = await newUser();
  const participant = await newUser("participant");
  const eventId = await newPublished(id, { capacity: "2" });
  await buyAnswered(eventId, "0001", participant.id);
  await buyAnswered(eventId, "0002");
  await buyAnswered(eventId);
  assert.equal(await updateEvent(id, eventId, eventForm({ capacity: "4", price: "150,00" })), null);
  await buyAnswered(eventId);
  const sold = { ...EMPTY, confirmed: 3, revenueCents: 35_000 };
  assert.deepEqual(await getDashboard(id, eventId), { ...sold, availableSeats: 1 });

  await buy(eventId);
  assert.deepEqual(await getDashboard(id, eventId), { ...sold, pending: 1 });

  assert.equal(await updateEvent(id, eventId, eventForm({ capacity: "10", price: "20,00" })), null);
  assert.deepEqual(await getDashboard(id, eventId), { ...sold, pending: 1, availableSeats: 6 });
});

test("R12: check-in soma 1 uma única vez e não altera Confirmados", async () => {
  const { id } = await newUser();
  const eventId = await newPublished(id);
  const { code } = await buyAnswered(eventId);
  await buyAnswered(eventId);
  assert.equal(await checkIn(id, eventId, code), "liberada");
  assert.equal(await checkIn(id, eventId, code), "ja_utilizado");
  assert.deepEqual(await getDashboard(id, eventId), {
    ...EMPTY,
    confirmed: 2,
    checkedIn: 1,
    availableSeats: 3,
    revenueCents: 20_000,
  });
});

test("R12: evento cancelado só conta estornados, mesmo com check-in feito", async () => {
  const { id } = await newUser();
  const eventId = await newPublished(id);
  const { code } = await buyAnswered(eventId);
  assert.equal(await checkIn(id, eventId, code), "liberada");
  await buy(eventId);
  // O efeito do cancelamento (R11), direto no banco.
  await query("UPDATE events SET status = 'cancelled' WHERE id = $1", [eventId]);
  await query(
    `UPDATE tickets SET status = CASE status WHEN 'confirmed' THEN 'refunded' ELSE 'cancelled' END
     WHERE event_id = $1`,
    [eventId],
  );
  assert.deepEqual(await getDashboard(id, eventId), { ...EMPTY, refunded: 1 });
});

test("R12: a receita passa do limite de integer sem estourar", async () => {
  const { id } = await newUser();
  const eventId = await newPublished(id, { price: "20.000.000,00" });
  await buyAnswered(eventId);
  await buyAnswered(eventId);
  assert.equal((await getDashboard(id, eventId))?.revenueCents, 4_000_000_000);
});

test("R13: o painel só existe para o dono e não mistura eventos", async () => {
  const { id } = await newUser();
  const eventId = await newPublished(id);
  const other = await newPublished(id);
  await buyAnswered(eventId);
  assert.equal(await getDashboard((await newUser()).id, eventId), null);
  assert.equal(await getDashboard(id, "evt_nao_existe"), null);
  assert.deepEqual(await getDashboard(id, other), { ...EMPTY, availableSeats: 5 });
});
