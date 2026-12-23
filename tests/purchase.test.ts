import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closePool, query } from "#server/db.ts";
import { findOwnedEvent, publishEvent, updateEvent } from "#server/events.ts";
import { processDueResponses, simulateGateway } from "#server/gateway.ts";
import { purchaseTicket } from "#server/purchase.ts";
import { card, eventForm, gatewayAnswers, newDraft, newPublished, newUser, statusOf } from "./support.ts";

after(closePool);

const email = "ana@example.com";
const buy = (eventId: string, ending = "0001") =>
  purchaseTicket({ eventId, email, cardNumber: card(ending) });
async function buyOk(eventId: string, ending?: string) {
  const result = await buy(eventId, ending);
  assert.ok("ticket" in result, JSON.stringify(result));
  return result.ticket;
}

test("R08: gateway responde conforme o final do cartão, dentro do prazo", () => {
  const cases = [
    ["0001", "approved", 2_000, 5_000],
    ["0002", "declined", 2_000, 5_000],
    ["0003", "approved", 30_000, 40_000],
    ["0004", "declined", 30_000, 40_000],
    ["1234", "declined", 2_000, 5_000],
  ] as const;
  for (const [ending, outcome, min, max] of cases) {
    for (let i = 0; i < 200; i++) {
      const response = simulateGateway(card(ending));
      assert.equal(response.outcome, outcome);
      assert.ok(response.delayMs >= min && response.delayMs < max, `${ending}: ${response.delayMs}`);
    }
  }
});

test("R06: entrada inválida é rejeitada antes de criar ingresso", async () => {
  const eventId = await newPublished((await newUser()).id);
  for (const cardNumber of ["123", `${card("0001")}0`, "400000000000000a", 4000000000000001, undefined]) {
    assert.deepEqual(await purchaseTicket({ eventId, email, cardNumber }), { error: "invalid_request" });
  }
  for (const bad of ["", "ana", "ana@x", undefined]) {
    assert.deepEqual(await purchaseTicket({ eventId, email: bad, cardNumber: card("0001") }), {
      error: "invalid_request",
    });
  }
  assert.deepEqual(await query("SELECT id FROM tickets WHERE event_id = $1", [eventId]), []);
});

test("R02: rascunho e evento inexistente não vendem; publicado vende", async () => {
  const organizer = await newUser();
  const id = await newDraft(organizer.id);
  assert.deepEqual(await buy(id), { error: "event_not_available" });
  assert.deepEqual(await buy("evt_nao_existe"), { error: "event_not_available" });
  await publishEvent(organizer.id, id);
  assert.equal((await buyOk(id)).status, "pending");
});

test("R05, R07, R08: pendente ocupa vaga e a recusa libera", async () => {
  const eventId = await newPublished((await newUser()).id, { capacity: "1" });
  const declined = await buyOk(eventId, "0002");
  assert.deepEqual(await buy(eventId), { error: "sold_out" });
  await gatewayAnswers(declined.id);
  assert.equal(await statusOf(declined.id), "declined");
  const confirmed = await buyOk(eventId);
  await gatewayAnswers(confirmed.id);
  assert.equal(await statusOf(confirmed.id), "confirmed");
  assert.deepEqual(await buy(eventId), { error: "sold_out" });
});

test("R07: 30 compras simultâneas em 5 vagas vendem 5, em 10 eventos novos", async () => {
  const organizer = await newUser();
  for (let round = 0; round < 10; round++) {
    const eventId = await newPublished(organizer.id, { capacity: "5" });
    const results = await Promise.all(Array.from({ length: 30 }, () => buy(eventId)));
    assert.equal(results.filter((result) => "ticket" in result).length, 5);
    assert.equal(results.filter((result) => "error" in result && result.error === "sold_out").length, 25);
    assert.equal((await findOwnedEvent(organizer.id, eventId))?.occupied, 5);
  }
});

test("R03 e R07: reduzir a lotação durante uma rajada nunca deixa vendidos acima da lotação", async () => {
  const organizer = await newUser();
  for (let round = 0; round < 5; round++) {
    const eventId = await newPublished(organizer.id, { capacity: "20" });
    await Promise.all([
      ...Array.from({ length: 15 }, () => buy(eventId)),
      updateEvent(organizer.id, eventId, eventForm({ capacity: "5" })),
      ...Array.from({ length: 15 }, () => buy(eventId)),
    ]);
    const event = await findOwnedEvent(organizer.id, eventId);
    assert.ok(event && event.occupied <= event.capacity, JSON.stringify(event));
  }
});

test("R03: preço novo vale só para as próximas compras, e a lotação respeita as ocupadas", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id, { capacity: "2", price: "100" });
  await buyOk(eventId);
  await buyOk(eventId);
  assert.deepEqual(await updateEvent(organizer.id, eventId, eventForm({ capacity: "1" })), {
    error: "lotacao_ocupada",
  });
  assert.equal(await updateEvent(organizer.id, eventId, eventForm({ capacity: "3", price: "150" })), null);
  await buyOk(eventId);
  const prices = await query("SELECT price_cents FROM tickets WHERE event_id = $1 ORDER BY created_at", [
    eventId,
  ]);
  assert.deepEqual(
    prices.map((row) => row.price_cents),
    [10000, 10000, 15000],
  );
});

test("R08: resposta só vale depois do prazo", async () => {
  const ticket = await buyOk(await newPublished((await newUser()).id));
  await processDueResponses();
  assert.equal(await statusOf(ticket.id), "pending");
});

test("R11: resposta atrasada não muda ingresso cancelado nem estornado", async () => {
  const eventId = await newPublished((await newUser()).id);
  for (const status of ["cancelled", "refunded"]) {
    const ticket = await buyOk(eventId);
    await query("UPDATE tickets SET status = $2 WHERE id = $1", [ticket.id, status]);
    await gatewayAnswers(ticket.id);
    assert.equal(await statusOf(ticket.id), status);
  }
});
