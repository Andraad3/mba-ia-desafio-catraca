import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closePool, query } from "#server/db.ts";
import { findPartnerTicket } from "#server/partner.ts";
import { purchaseTicket } from "#server/purchase.ts";
import { POST as purchase } from "../src/app/api/partner/events/[eventId]/purchases/route.ts";
import { GET as listEvents } from "../src/app/api/partner/events/route.ts";
import { GET as getTicket } from "../src/app/api/partner/tickets/[ticketId]/route.ts";
import { card, gatewayAnswers, inDays, newDraft, newPublished, newUser } from "./support.ts";

after(closePool);

const KEY = process.env.PARTNER_API_KEY ?? "";
const URL_BASE = "http://localhost/api/partner";
const validBody = { buyerEmail: "ana@example.com", cardNumber: card("0001") };

const keyHeader = (key: string | null): Record<string, string> => (key === null ? {} : { "X-Api-Key": key });

const list = (key: string | null = KEY) =>
  listEvents(new Request(`${URL_BASE}/events`, { headers: keyHeader(key) }));

const consult = (ticketId: string, key: string | null = KEY) =>
  getTicket(new Request(`${URL_BASE}/tickets/${ticketId}`, { headers: keyHeader(key) }), {
    params: Promise.resolve({ ticketId }),
  });

const buyRaw = (eventId: string, body: string, key: string | null = KEY) =>
  purchase(
    new Request(`${URL_BASE}/events/${eventId}/purchases`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...keyHeader(key) },
      body,
    }),
    { params: Promise.resolve({ eventId }) },
  );

const buy = (eventId: string, ending = "0001") =>
  buyRaw(eventId, JSON.stringify({ ...validBody, cardNumber: card(ending) }));

async function assertAnswer(response: Response, status: number, body: unknown) {
  assert.equal(response.status, status);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), body);
}

async function buyOk(eventId: string, ending?: string): Promise<{ ticketId: string; code: string }> {
  const response = await buy(eventId, ending);
  assert.equal(response.status, 202);
  return response.json();
}

async function listed(eventId: string) {
  const events: { id: string; availableSeats: number }[] = await (await list()).json();
  return events.find((event) => event.id === eventId);
}

test("AC-F05-1: sem chave ou com chave errada, as três rotas respondem 401", async () => {
  for (const key of [null, "", "errada", `${KEY}x`]) {
    const responses = [await list(key), await buyRaw("evt_x", "{quebrado", key), await consult("tkt_x", key)];
    for (const response of responses) await assertAnswer(response, 401, { error: "unauthorized" });
  }
});

test("AC-F05-1: sem PARTNER_API_KEY configurada, nenhuma chave é aceita", async () => {
  delete process.env.PARTNER_API_KEY;
  try {
    for (const key of ["", "undefined", KEY]) assert.equal((await list(key)).status, 401);
  } finally {
    process.env.PARTNER_API_KEY = KEY;
  }
});

test("AC-F05-2, XF-F05-F02-1: lista só os publicados, no formato do contrato", async () => {
  const organizer = await newUser();
  const startsAt = inDays(30);
  const draft = await newDraft(organizer.id);
  const id = await newPublished(organizer.id, { capacity: "2", startsAt });
  assert.equal(await listed(draft), undefined);
  assert.deepEqual(await listed(id), {
    id,
    name: "Jazz no Porão",
    startsAt: `${startsAt}:00-03:00`,
    priceCents: 10000,
    availableSeats: 2,
  });
});

test("AC-F05-3, AC-F05-5: compra pendente, consulta até a confirmação e o check-in", async () => {
  const eventId = await newPublished((await newUser()).id);
  const response = await buy(eventId);
  assert.equal(response.status, 202);
  const bought = await response.json();
  assert.deepEqual(bought, { ticketId: bought.ticketId, code: bought.code, status: "pending" });
  assert.match(bought.ticketId, /^tkt_/);
  assert.match(bought.code, /^[A-Z2-9]{8}$/);

  const ticket = { ...bought, eventId, checkedIn: false };
  await assertAnswer(await consult(bought.ticketId), 200, ticket);
  await gatewayAnswers(bought.ticketId);
  await assertAnswer(await consult(bought.ticketId), 200, { ...ticket, status: "confirmed" });
  await query("UPDATE tickets SET checked_in_at = now() WHERE id = $1", [bought.ticketId]);
  await assertAnswer(await consult(bought.ticketId), 200, {
    ...ticket,
    status: "confirmed",
    checkedIn: true,
  });
});

test("AC-F05-3: a compra não se vincula à conta dona do e-mail", async () => {
  const eventId = await newPublished((await newUser()).id);
  const { email } = await newUser("participant");
  const response = await buyRaw(eventId, JSON.stringify({ ...validBody, buyerEmail: email }));
  const { ticketId } = await response.json();
  assert.deepEqual(await query("SELECT buyer_id, buyer_email FROM tickets WHERE id = $1", [ticketId]), [
    { buyer_id: null, buyer_email: email },
  ]);
});

test("AC-F05-4: corpo inválido vem antes do evento, e o evento antes da vaga", async () => {
  const organizer = await newUser();
  const soldOut = await newPublished(organizer.id, { capacity: "1" });
  await buyOk(soldOut);
  const draft = await newDraft(organizer.id);
  const cases = [
    [soldOut, 409, "sold_out"],
    [draft, 404, "event_not_available"],
    ["evt_nao_existe", 404, "event_not_available"],
  ] as const;
  const invalidBodies = [
    JSON.stringify({ buyerEmail: validBody.buyerEmail }),
    JSON.stringify({ cardNumber: validBody.cardNumber }),
    JSON.stringify({ ...validBody, buyerEmail: "ana" }),
    JSON.stringify({ ...validBody, cardNumber: "123" }),
    JSON.stringify({ ...validBody, cardNumber: 4000000000000001 }),
    "{quebrado",
    "",
    "null",
    "[]",
    '"texto"',
  ];
  for (const [eventId, status, error] of cases) {
    for (const body of invalidBodies) {
      await assertAnswer(await buyRaw(eventId, body), 422, { error: "invalid_request" });
    }
    await assertAnswer(await buy(eventId), status, { error });
  }
});

test("AC-F05-5: ingresso inexistente responde 404", async () => {
  await assertAnswer(await consult("tkt_nao_existe"), 404, { error: "ticket_not_found" });
});

test("XF-F05-F03-1: compra pendente zera as vagas e a recusa devolve", async () => {
  const eventId = await newPublished((await newUser()).id, { capacity: "1" });
  const { ticketId } = await buyOk(eventId, "0004");
  assert.equal((await listed(eventId))?.availableSeats, 0);
  await assertAnswer(await buy(eventId), 409, { error: "sold_out" });
  await gatewayAnswers(ticketId);
  assert.equal((await (await consult(ticketId)).json()).status, "declined");
  assert.equal((await listed(eventId))?.availableSeats, 1);
});

test("XF-F05-F03-2: 30 compras simultâneas em 5 vagas dão 5 respostas 202 e 25 respostas 409", async () => {
  const organizer = await newUser();
  for (let round = 0; round < 2; round++) {
    const eventId = await newPublished(organizer.id, { capacity: "5" });
    const responses = await Promise.all(Array.from({ length: 30 }, () => buy(eventId)));
    assert.equal(responses.filter((response) => response.status === 202).length, 5);
    assert.equal(responses.filter((response) => response.status === 409).length, 25);
    assert.equal((await listed(eventId))?.availableSeats, 0);
  }
});

test("byte nulo é entrada inválida ou id inexistente, não erro interno", async () => {
  const cardNumber = card("0001");
  assert.deepEqual(await purchaseTicket({ eventId: "evt_x", email: "a\0@example.com", cardNumber }), {
    error: "invalid_request",
  });
  assert.deepEqual(await purchaseTicket({ eventId: "evt_\0", email: "a@example.com", cardNumber }), {
    error: "event_not_available",
  });
  assert.equal(await findPartnerTicket("tkt_\0"), null);
});
