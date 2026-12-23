import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closePool, query } from "#server/db.ts";
import { listMyTickets } from "#server/my-tickets.ts";
import { createSession } from "#server/session.ts";
import { POST } from "../src/app/eventos/[id]/comprar/route.ts";
import { card, gatewayAnswers, newDraft, newPublished, newUser } from "./support.ts";

after(closePool);

/** Envia o formulário de compra e devolve o destino do redirect. */
async function submit(eventId: string, cardNumber: string, userId?: string) {
  const session = userId ? ((await createSession(userId)).split(";")[0] ?? "") : "";
  const request = new Request("http://x/", {
    method: "POST",
    headers: { cookie: session },
    body: new URLSearchParams({ cardNumber }),
  });
  const response = await POST(request, { params: Promise.resolve({ id: eventId }) });
  assert.equal(response.status, 303);
  return response.headers.get("location");
}

const ticketsOf = (eventId: string) =>
  query("SELECT buyer_id, buyer_email FROM tickets WHERE event_id = $1", [eventId]);

test("R06: visitante vai para o login e organizador não compra", async () => {
  const organizer = await newUser();
  const eventId = await newPublished(organizer.id);
  assert.equal(await submit(eventId, card("0001")), "/entrar");
  assert.equal(await submit(eventId, card("0001"), organizer.id), "/organizador");
  assert.deepEqual(await ticketsOf(eventId), []);
});

test("R06: participante compra, com ou sem espaços no cartão, e o ingresso fica na conta dele", async () => {
  const eventId = await newPublished((await newUser()).id);
  const buyer = await newUser("participant");
  assert.equal(await submit(eventId, card("0001"), buyer.id), "/meus-ingressos?ok=comprado");
  assert.equal(await submit(eventId, "4000 0000 0000 0001", buyer.id), "/meus-ingressos?ok=comprado");
  const ticket = { buyer_id: buyer.id, buyer_email: buyer.email };
  assert.deepEqual(await ticketsOf(eventId), [ticket, ticket]);
});

test("R02 e R07: cada erro da compra volta para a página certa, sem criar ingresso", async () => {
  const organizer = await newUser();
  const buyer = await newUser("participant");
  const draft = await newDraft(organizer.id);
  assert.equal(await submit(draft, card("0001"), buyer.id), "/?erro=event_not_available");
  const eventId = await newPublished(organizer.id, { capacity: "1" });
  assert.equal(await submit(eventId, "123", buyer.id), `/eventos/${eventId}?erro=invalid_request`);
  assert.equal(await submit("a\r\nb", "123", buyer.id), "/eventos/a%0D%0Ab?erro=invalid_request");
  assert.deepEqual(await ticketsOf(eventId), []);
  await submit(eventId, card("0001"), buyer.id);
  assert.equal(await submit(eventId, card("0001"), buyer.id), `/eventos/${eventId}?erro=sold_out`);
  assert.equal((await ticketsOf(eventId)).length, 1);
});

test("R09: a lista traz só os ingressos da conta, mais recentes primeiro, mesmo de evento cancelado", async () => {
  const organizer = await newUser();
  const [buyer, other] = [await newUser("participant"), await newUser("participant")];
  const first = await newPublished(organizer.id, { name: "Primeiro" });
  const second = await newPublished(organizer.id, { name: "Segundo" });
  await submit(first, card("0001"), buyer.id);
  await submit(second, card("0002"), buyer.id);
  await submit(second, card("0001"), other.id);

  const [recent] = await listMyTickets(buyer.id);
  assert.ok(recent);
  await gatewayAnswers(recent.id);
  await query("UPDATE events SET status = 'cancelled' WHERE id = $1", [first]);

  const list = await listMyTickets(buyer.id);
  assert.deepEqual(
    list.map(({ eventName, status }) => [eventName, status]),
    [
      ["Segundo", "declined"],
      ["Primeiro", "pending"],
    ],
  );
  const [saved] = await query("SELECT code FROM tickets WHERE event_id = $1", [first]);
  assert.equal(list[1]?.code, saved?.code);
  assert.equal((await listMyTickets(other.id)).length, 1);
});
