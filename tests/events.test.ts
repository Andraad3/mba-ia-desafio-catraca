import assert from "node:assert/strict";
import { after, test } from "node:test";
import { closePool } from "#server/db.ts";
import {
  findEventOnSale,
  findOwnedEvent,
  listEventsOnSale,
  listOwnedEvents,
  parseEventForm,
  publishEvent,
  updateEvent,
} from "#server/events.ts";
import { formatPrice, parseLocalDateTime, parsePriceCents, toBrasiliaIso } from "#server/format.ts";
import { availableSeats } from "#server/seats.ts";
import { eventForm, inDays, newDraft, newPublished, newUser } from "./support.ts";

after(closePool);

test("preço em reais vira centavos", () => {
  const cases = {
    "100": 10000,
    "100,00": 10000,
    "100.5": 10050,
    "0,29": 29,
    "1.000,00": 100000,
    "1.000": 100000,
  };
  for (const [raw, cents] of Object.entries(cases)) assert.equal(parsePriceCents(raw), cents, raw);
  for (const raw of ["", "abc", "-1", "1,234", "10,", "1e3"]) assert.equal(parsePriceCents(raw), null, raw);
  assert.equal(formatPrice(35000), "R$ 350,00");
});

test("data é lida e escrita no horário de Brasília", () => {
  const date = parseLocalDateTime("2026-12-05T21:00");
  assert.equal(date?.toISOString(), "2026-12-06T00:00:00.000Z");
  assert.equal(toBrasiliaIso(date), "2026-12-05T21:00:00-03:00");
  for (const raw of ["", "2027-02-31T20:00", "2027-13-01T20:00", "2027-01-01"]) {
    assert.equal(parseLocalDateTime(raw), null, raw);
  }
});

test("R01: campos inválidos são rejeitados", () => {
  const cases = [
    [{ name: " " }, "nome"],
    [{ venue: "" }, "local"],
    [{ startsAt: "ontem" }, "data"],
    [{ startsAt: inDays(-1) }, "data_passada"],
    [{ capacity: "0" }, "lotacao"],
    [{ capacity: "2.5" }, "lotacao"],
    [{ capacity: "-3" }, "lotacao"],
    [{ price: "0" }, "preco"],
    [{ price: "abc" }, "preco"],
  ] as const;
  for (const [changes, error] of cases) assert.deepEqual(parseEventForm(eventForm(changes)), { error });
});

test("R01: não há teto de lotação nem de preço além do que cabe no banco", async () => {
  const organizer = await newUser();
  const id = await newDraft(organizer.id, { capacity: "2147483647", price: "21474836,47" });
  const event = await findOwnedEvent(organizer.id, id);
  assert.deepEqual([event?.capacity, event?.priceCents], [2_147_483_647, 2_147_483_647]);
  assert.deepEqual(parseEventForm(eventForm({ capacity: "2147483648" })), { error: "lotacao" });
});

test("R02: nasce rascunho e só o publicado está à venda", async () => {
  const organizer = await newUser();
  const id = await newDraft(organizer.id);
  assert.equal((await findOwnedEvent(organizer.id, id))?.status, "draft");
  assert.equal(await findEventOnSale(id), null);
  assert.equal(await publishEvent(organizer.id, id), null);
  assert.equal((await findEventOnSale(id))?.id, id);
  assert.ok((await listEventsOnSale()).some((event) => event.id === id));
  assert.deepEqual(await publishEvent(organizer.id, id), { error: "ja_publicado" });
});

test("R01 e R03: edita evento publicado, mas não para o passado", async () => {
  const organizer = await newUser();
  const id = await newPublished(organizer.id);
  assert.equal(
    await updateEvent(organizer.id, id, eventForm({ name: "Novo", price: "150", capacity: "9" })),
    null,
  );
  const event = await findOwnedEvent(organizer.id, id);
  assert.deepEqual([event?.name, event?.priceCents, event?.capacity], ["Novo", 15000, 9]);
  assert.equal(event?.status, "published");
  assert.deepEqual(await updateEvent(organizer.id, id, eventForm({ startsAt: inDays(-1) })), {
    error: "data_passada",
  });
});

test("R13: evento de outro organizador responde como inexistente", async () => {
  const [a, b] = [await newUser(), await newUser()];
  const id = await newDraft(a.id);
  assert.equal(await findOwnedEvent(b.id, id), null);
  assert.deepEqual(await listOwnedEvents(b.id), []);
  assert.deepEqual(await updateEvent(b.id, id, eventForm({ name: "Invadido" })), { error: "nao_encontrado" });
  assert.deepEqual(await publishEvent(b.id, id), { error: "nao_encontrado" });
  const event = await findOwnedEvent(a.id, id);
  assert.deepEqual([event?.name, event?.status], ["Jazz no Porão", "draft"]);
});

test("R05: vagas disponíveis", () => {
  assert.equal(availableSeats({ status: "published", capacity: 5, occupied: 2 }), 3);
  assert.equal(availableSeats({ status: "cancelled", capacity: 5, occupied: 2 }), 0);
});
