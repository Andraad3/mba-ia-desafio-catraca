import assert from "node:assert/strict";
import { after, test } from "node:test";
import { cancelEvent } from "#server/cancellation.ts";
import { checkIn } from "#server/checkin.ts";
import { closePool, query, withTransaction } from "#server/db.ts";
import { findOwnedEvent, listEventsOnSale, publishEvent, updateEvent } from "#server/events.ts";
import { processDueResponses } from "#server/gateway.ts";
import { purchaseTicket } from "#server/purchase.ts";
import { availableSeats } from "#server/seats.ts";
import { createSession } from "#server/session.ts";
import { POST } from "../src/app/organizador/eventos/[id]/cancelar/route.ts";
import { card, eventForm, gatewayAnswers, newDraft, newPublished, newUser, statusOf } from "./support.ts";

after(closePool);

const buy = (eventId: string, ending = "0001") =>
  purchaseTicket({ eventId, email: "ana@example.com", cardNumber: card(ending) });

async function buyOk(eventId: string, ending?: string) {
  const result = await buy(eventId, ending);
  assert.ok("ticket" in result, JSON.stringify(result));
  return result.ticket;
}

async function buyAnswered(eventId: string, ending?: string) {
  const ticket = await buyOk(eventId, ending);
  await gatewayAnswers(ticket.id);
  return ticket;
}

async function countByStatus(eventId: string): Promise<Record<string, number>> {
  const rows = await query<{ status: string; total: number }>(
    "SELECT status, count(*)::int AS total FROM tickets WHERE event_id = $1 GROUP BY status",
    [eventId],
  );
  return Object.fromEntries(rows.map((row) => [row.status, row.total]));
}

/** Vence as respostas de todos os ingressos do evento, sem processá-las. */
const makeResponsesDue = (eventId: string) =>
  query(
    `UPDATE gateway_responses SET respond_at = now()
     WHERE ticket_id IN (SELECT id FROM tickets WHERE event_id = $1)`,
    [eventId],
  );

test("R11: confirmado vira estornado, pendente vira cancelado e recusado não muda", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const otherEventId = await newPublished(organizer.id);
  const pending = await buyOk(eventId, "0003");
  const confirmed = await buyAnswered(eventId);
  const declined = await buyAnswered(eventId, "0002");
  const elsewhere = await buyAnswered(otherEventId);

  assert.equal(await cancelEvent(organizer.id, eventId), null);
  assert.equal(await statusOf(pending.id), "cancelled");
  assert.equal(await statusOf(confirmed.id), "refunded");
  assert.equal(await statusOf(declined.id), "declined");
  assert.equal(await statusOf(elsewhere.id), "confirmed");
  assert.equal((await findOwnedEvent(organizer.id, otherEventId))?.status, "published");
});

test("R11: resposta do gateway depois do cancelamento é consumida sem efeito", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const confirmed = await buyAnswered(eventId);
  const pending = [await buyOk(eventId, "0003"), await buyOk(eventId, "0004")];
  assert.equal(await cancelEvent(organizer.id, eventId), null);
  for (const ticket of pending) {
    await gatewayAnswers(ticket.id);
    assert.equal(await statusOf(ticket.id), "cancelled");
    const [response] = await query("SELECT processed_at FROM gateway_responses WHERE ticket_id = $1", [
      ticket.id,
    ]);
    assert.ok(response?.processed_at);
  }
  assert.equal(await statusOf(confirmed.id), "refunded");
});

test("R11: cancelado é irreversível, sai da venda e fica sem vagas", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  assert.equal(await cancelEvent(organizer.id, eventId), null);
  assert.deepEqual(await cancelEvent(organizer.id, eventId), { error: "cancelado" });
  assert.deepEqual(await publishEvent(organizer.id, eventId), { error: "cancelado" });
  assert.deepEqual(await updateEvent(organizer.id, eventId, eventForm()), { error: "cancelado" });
  assert.deepEqual(await buy(eventId), { error: "event_not_available" });
  assert.ok(!(await listEventsOnSale()).some((event) => event.id === eventId));
  const event = await findOwnedEvent(organizer.id, eventId);
  assert.ok(event);
  assert.equal(event.status, "cancelled");
  assert.equal(availableSeats(event), 0);
});

test("R11: rascunho não pode ser cancelado", async () => {
  const organizer = await newUser();
  const eventId = await newDraft(organizer.id);
  assert.deepEqual(await cancelEvent(organizer.id, eventId), { error: "nao_publicado" });
  assert.equal((await findOwnedEvent(organizer.id, eventId))?.status, "draft");
});

test("R13: só o dono cancela o evento", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const ticket = await buyAnswered(eventId);
  assert.deepEqual(await cancelEvent((await newUser()).id, eventId), { error: "nao_encontrado" });
  assert.deepEqual(await cancelEvent(organizer.id, "evt_nao_existe"), { error: "nao_encontrado" });
  assert.equal((await findOwnedEvent(organizer.id, eventId))?.status, "published");
  assert.equal(await statusOf(ticket.id), "confirmed");
});

test("R11: check-in anterior fica registrado no ingresso estornado", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const ticket = await buyAnswered(eventId);
  assert.equal(await checkIn(organizer.id, eventId, ticket.code), "liberada");
  assert.equal(await cancelEvent(organizer.id, eventId), null);
  const [row] = await query("SELECT status, checked_in_at FROM tickets WHERE id = $1", [ticket.id]);
  assert.equal(row?.status, "refunded");
  assert.ok(row?.checked_in_at);
});

test("R11: cancelar durante uma rajada de compras não deixa pendente, em 10 rodadas", async () => {
  const organizer = await newUser();
  for (let round = 0; round < 10; round++) {
    const eventId = await newPublished(organizer.id, { capacity: "30" });
    const burst = () => Array.from({ length: 15 }, () => buy(eventId));
    const [before, cancelled, afterwards] = await Promise.all([
      Promise.all(burst()),
      cancelEvent(organizer.id, eventId),
      Promise.all(burst()),
    ]);
    assert.equal(cancelled, null);
    const results = [...before, ...afterwards];
    const sold = results.filter((result) => "ticket" in result).length;
    for (const result of results) {
      if ("error" in result) assert.equal(result.error, "event_not_available");
    }
    // Toda compra aceita aconteceu antes do cancelamento, e foi cancelada por ele.
    assert.deepEqual(await countByStatus(eventId), sold > 0 ? { cancelled: sold } : {});
  }
});

test("R11: cancelar enquanto o gateway responde não deixa pendente nem confirmado, em 20 rodadas", async () => {
  const organizer = await newUser();
  for (let round = 0; round < 20; round++) {
    const eventId = await newPublished(organizer.id, { capacity: "20" });
    await Promise.all(Array.from({ length: 20 }, (_, i) => buyOk(eventId, i % 4 === 0 ? "0002" : "0001")));
    await makeResponsesDue(eventId);
    const [, cancelled] = await Promise.all([
      processDueResponses(),
      // O atraso crescente faz o cancelamento cair em pontos diferentes do lote de respostas.
      new Promise((resolve) => setTimeout(resolve, round)).then(() => cancelEvent(organizer.id, eventId)),
      processDueResponses(),
    ]);
    assert.equal(cancelled, null);
    await processDueResponses();
    const { cancelled: wasPending = 0, refunded = 0, declined = 0, ...others } = await countByStatus(eventId);
    assert.deepEqual(others, {});
    assert.equal(wasPending + refunded + declined, 20);
  }
});

test("R11: confirmação ainda não commitada quando o cancelamento chega vira estorno", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const ticket = await buyOk(eventId);
  let cancelling: ReturnType<typeof cancelEvent> | undefined;
  await withTransaction(async (gateway) => {
    await gateway.query("UPDATE tickets SET status = 'confirmed' WHERE id = $1 AND status = 'pending'", [
      ticket.id,
    ]);
    cancelling = cancelEvent(organizer.id, eventId);
    await waitForBlockedUpdate();
  });
  assert.equal(await cancelling, null);
  assert.equal(await statusOf(ticket.id), "refunded");
});

/** Espera até o UPDATE de ingressos do cancelamento estar parado em uma trava. */
async function waitForBlockedUpdate(): Promise<void> {
  for (let attempt = 0; attempt < 200; attempt++) {
    const blocked = await query(
      `SELECT 1 FROM pg_stat_activity WHERE datname = current_database()
       AND wait_event_type = 'Lock' AND query LIKE 'UPDATE tickets SET status = CASE status%'`,
    );
    if (blocked.length > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  assert.fail("o cancelamento não esperou pelo gateway");
}

test("R10 e R11: cancelar durante check-ins não deixa confirmado, em 10 rodadas", async () => {
  const organizer = await newUser();
  for (let round = 0; round < 10; round++) {
    const eventId = await newPublished(organizer.id, { capacity: "10" });
    const tickets = await Promise.all(Array.from({ length: 10 }, () => buyOk(eventId)));
    await makeResponsesDue(eventId);
    await processDueResponses();
    assert.deepEqual(await countByStatus(eventId), { confirmed: 10 });

    const enter = (from: number, to: number) =>
      Promise.all(tickets.slice(from, to).map((ticket) => checkIn(organizer.id, eventId, ticket.code)));
    const [before, cancelled, afterwards] = await Promise.all([
      enter(0, 5),
      cancelEvent(organizer.id, eventId),
      enter(5, 10),
    ]);
    assert.equal(cancelled, null);
    const results = [...before, ...afterwards];
    assert.ok(results.every((result) => result === "liberada" || result === "cancelado"));
    assert.deepEqual(await countByStatus(eventId), { refunded: 10 });
    const [row] = await query(
      "SELECT count(checked_in_at)::int AS entered FROM tickets WHERE event_id = $1",
      [eventId],
    );
    assert.equal(row?.entered, results.filter((result) => result === "liberada").length);
  }
});

test("R11: de 5 cancelamentos simultâneos, só um vale", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const results = await Promise.all(Array.from({ length: 5 }, () => cancelEvent(organizer.id, eventId)));
  assert.equal(results.filter((result) => result === null).length, 1);
  assert.equal(results.filter((result) => result?.error === "cancelado").length, 4);
});

test("rota: cada situação responde como a spec, e só o dono cancela", async () => {
  const submit = async (eventId: string, userId?: string) => {
    const cookie = userId ? ((await createSession(userId)).split(";")[0] ?? "") : "";
    const request = new Request("http://x/", { method: "POST", headers: { cookie } });
    const response = await POST(request, { params: Promise.resolve({ id: eventId }) });
    return [response.status, response.headers.get("location")];
  };
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  const page = `/organizador/eventos/${eventId}`;
  assert.deepEqual(await submit(eventId), [303, "/entrar"]);
  assert.deepEqual(await submit(eventId, (await newUser("participant")).id), [303, "/"]);
  assert.deepEqual(await submit(eventId, (await newUser()).id), [404, null]);
  assert.equal((await findOwnedEvent(organizer.id, eventId))?.status, "published");
  assert.deepEqual(await submit(eventId, organizer.id), [303, `${page}?ok=cancelado`]);
  assert.deepEqual(await submit(eventId, organizer.id), [303, `${page}?erro=cancelado`]);
  const draft = await newDraft(organizer.id);
  assert.deepEqual(await submit(draft, organizer.id), [
    303,
    `/organizador/eventos/${draft}?erro=nao_publicado`,
  ]);
});
