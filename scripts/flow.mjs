#!/usr/bin/env node
// Fluxo do avaliador (docs/brief.md), passos 2 a 16, contra o produto no ar.
// Os cenários de E1, E3 e das rajadas correm ao mesmo tempo; as esperas do brief são respeitadas.
import { setTimeout as sleep } from "node:timers/promises";

const WEB = process.env.WEB ?? "http://localhost:3080";
const API = process.env.API ?? WEB;
const KEY = process.env.KEY ?? "catraca-parceiro-local";
const BURSTS = Number(process.env.BURSTS ?? 2);
const run = Date.now().toString(36);
const CARD = { ok: "4000000000000001", slowOk: "4000000000000003", slowNo: "4000000000000004" };
const DAY = 864e5;

let failures = 0;
function check(step, name, actual, expected) {
  const [a, e] = [JSON.stringify(actual), JSON.stringify(expected)];
  if (a !== e) failures++;
  console.log(`${a === e ? "✔" : "✖"} passo ${step}: ${name}${a === e ? "" : ` — esperado ${e}, veio ${a}`}`);
}

const visible = (html) =>
  html
    .replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
const localDate = (days) => new Date(Date.now() + days * DAY - 3 * 36e5).toISOString().slice(0, 16);

class Browser {
  cookie = "";
  async request(path, form) {
    const response = await fetch(WEB + path, {
      method: form ? "POST" : "GET",
      body: form && new URLSearchParams(form),
      headers: { cookie: this.cookie },
      redirect: "manual",
    });
    const set = response.headers.get("set-cookie");
    if (set) this.cookie = set.split(";")[0];
    const location = response.headers.get("location");
    if (location) return this.request(location);
    const html = await response.text();
    return { status: response.status, path, html, text: visible(html) };
  }
  async login(email) {
    await this.request("/auth/login", { email, password: "catraca123" });
    return this;
  }
  async newEvent(name, capacity, price, days = 30) {
    const form = { name, venue: "Bar do Fluxo", startsAt: localDate(days), capacity, price };
    const page = await this.request("/organizador/eventos", form);
    return { page, form, id: page.path.match(/evt_[a-z0-9]+/)?.[0] };
  }
  manage = (id, action = "", form = undefined) =>
    this.request(`/organizador/eventos/${id}${action}`, action ? (form ?? {}) : undefined);
  async panel(id) {
    const { text } = await this.manage(id);
    const labels = ["Confirmados", "Pendentes", "Check-ins", "Vagas disponíveis", "Receita", "Estornados"];
    return labels.map((label) => text.match(new RegExp(`${label} ((?:R\\$ )?[\\d.,]+)`))?.[1]);
  }
}

async function api(path, { body, key = KEY } = {}) {
  const response = await fetch(`${API}/api/partner${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(key ? { "X-Api-Key": key } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: await response.json() };
}
const buy = (id, cardNumber, buyerEmail = "t@example.com") =>
  api(`/events/${id}/purchases`, { body: { buyerEmail, cardNumber } });
const listed = async (id) => (await api("/events")).body.find((event) => event.id === id);
const ticket = async (id) => (await api(`/tickets/${id}`)).body;
async function reaches(ticketId, status, seconds) {
  const deadline = Date.now() + seconds * 1000;
  while (Date.now() < deadline) {
    if ((await ticket(ticketId)).status === status) return status;
    await sleep(200);
  }
  return (await ticket(ticketId)).status;
}

const anon = new Browser();
const a = await new Browser().login("org.a@catraca.test");
const b = await new Browser().login("org.b@catraca.test");
const seeded = await new Browser().login("participante@catraca.test");

async function scenarioE1() {
  const name = `E1 ${run}`;
  const { id, form } = await a.newEvent(name, "2", "100,00");
  check(2, "rascunho fora da vitrine", (await anon.request("/")).text.includes(name), false);
  check(2, "rascunho fora da API", await listed(id), undefined);

  const past = await a.newEvent(`Passado ${run}`, "2", "100,00", -1);
  check(3, "data de ontem rejeitada", past.page.text.includes("precisa estar no futuro"), true);
  check(3, "evento não criado", (await a.request("/organizador")).text.includes(`Passado ${run}`), false);

  await a.manage(id, "/publicar");
  check(4, "publicado na vitrine", (await anon.request("/")).text.includes(name), true);
  const onSale = await listed(id);
  check(4, "publicado na API", [onSale?.availableSeats, onSale?.priceCents], [2, 10000]);

  const buyer = new Browser();
  await buyer.request("/auth/cadastro", {
    name: "Ana",
    email: `ana-${run}@example.com`,
    password: "segredo123",
  });
  const mine = await buyer.request(`/eventos/${id}/comprar`, { cardNumber: CARD.ok });
  const row = new RegExp(`${name}.*?(pendente|confirmado).*?([A-Z0-9]{8})`);
  const c1 = mine.text.match(row)?.[2];
  check(5, "Meus ingressos começa pendente", mine.text.match(row)?.[1], "pendente");
  await sleep(5000);
  check(5, "confirmado em 5 s", (await buyer.request("/meus-ingressos")).text.match(row)?.[1], "confirmado");

  const t2 = await buy(id, CARD.slowNo);
  const t2At = Date.now();
  check(6, "compra pela API", [t2.status, t2.body.status], [202, "pending"]);
  check(6, "sem vagas na API", (await listed(id))?.availableSeats, 0);

  const refused = await buy(id, CARD.ok);
  check(7, "API esgotada", [refused.status, refused.body], [409, { error: "sold_out" }]);
  check(
    7,
    "vitrine esgotada",
    (await buyer.request(`/eventos/${id}`)).text.includes("Ingressos esgotados"),
    true,
  );

  await sleep(t2At + 45_000 - Date.now());
  check(8, "T2 recusado", (await ticket(t2.body.ticketId)).status, "declined");
  check(8, "vaga liberada", (await listed(id))?.availableSeats, 1);
  const t3 = await buy(id, CARD.ok);
  check(8, "T3 confirmado", await reaches(t3.body.ticketId, "confirmed", 5), "confirmed");

  const reduced = await a.manage(id, "/editar", { ...form, capacity: "1" });
  check(9, "redução rejeitada", reduced.text.includes("menor que as vagas ocupadas"), true);
  check(9, "lotação intacta", (await a.manage(id)).text.includes("Lotação 2"), true);
  await a.manage(id, "/editar", { ...form, capacity: "3", price: "150,00" });
  const t4 = await buy(id, CARD.ok);
  check(9, "T4 confirmado", await reaches(t4.body.ticketId, "confirmed", 5), "confirmed");
  check(9, "painel", await a.panel(id), ["3", "0", "0", "0", "R$ 350,00", "0"]);

  const checkIn = async (code) =>
    (await a.manage(id, "/checkin", { code })).text.match(
      /Entrada liberada|Ingresso já utilizado|Ingresso não confirmado|Ingresso inválido para este evento/,
    )?.[0];
  check(10, "C1", await checkIn(c1), "Entrada liberada");
  check(10, "C1 de novo", await checkIn(c1), "Ingresso já utilizado");
  check(10, "C2", await checkIn(t2.body.code), "Ingresso não confirmado");
  check(10, "código inexistente", await checkIn("ZZZZZZZZ"), "Ingresso inválido para este evento");
  check(10, "painel com check-in", (await a.panel(id))[2], "1");

  check(11, "lista de B sem E1", (await b.request("/organizador")).text.includes(name), false);
  for (const [who, browser] of Object.entries({
    "organizador B": b,
    participante: seeded,
    visitante: anon,
  })) {
    const page = await browser.request(`/organizador/eventos/${id}`);
    const leak = [name, "Receita", "Bar do Fluxo"].some(
      (text) => page.path !== "/" && page.html.includes(text),
    );
    check(11, `${who} não vê a gestão de E1`, leak || page.html.includes("Confirmados"), false);
  }
  const e2 = await b.newEvent(`E2 ${run}`, "1", "20,00");
  await b.manage(e2.id, "/publicar");
  const t = await buy(e2.id, CARD.ok);
  await reaches(t.body.ticketId, "confirmed", 5);
  check(11, "C3 no check-in de E1", await checkIn(t.body.code), "Ingresso inválido para este evento");
}

async function scenarioE3() {
  const name = `E3 ${run}`;
  const { id, form } = await a.newEvent(name, "5", "50,00");
  await a.manage(id, "/publicar");
  const t5 = (await buy(id, CARD.slowOk)).body;
  const t5At = Date.now();
  const t6 = (await buy(id, CARD.ok)).body;
  check(12, "T6 confirmado", await reaches(t6.ticketId, "confirmed", 5), "confirmed");
  await a.manage(id, "/cancelar");

  check(13, "fora da vitrine", (await anon.request("/")).text.includes(name), false);
  check(13, "fora da API", await listed(id), undefined);
  const refused = await buy(id, CARD.ok);
  check(13, "compra recusada", [refused.status, refused.body], [404, { error: "event_not_available" }]);
  check(13, "T6 estornado", await reaches(t6.ticketId, "refunded", 10), "refunded");
  check(13, "T5 cancelado", await reaches(t5.ticketId, "cancelled", 10), "cancelled");
  check(13, "gestão sem edição", (await a.manage(id)).html.includes(`/${id}/editar`), false);
  await a.manage(id, "/editar", { ...form, name: "Alterado" });
  check(13, "edição direta rejeitada", (await a.manage(id)).text.includes(name), true);

  await sleep(t5At + 45_000 - Date.now());
  check(14, "T5 segue cancelado", (await ticket(t5.ticketId)).status, "cancelled");
  const door = await a.manage(id, "/checkin", { code: t6.code });
  check(14, "check-in cancelado", door.text.includes("Evento cancelado"), true);
  check(14, "painel", await a.panel(id), ["0", "0", "0", "0", "R$ 0,00", "1"]);
}

async function bursts() {
  for (let round = 1; round <= BURSTS; round++) {
    const { id } = await a.newEvent(`Rajada ${round} ${run}`, "5", "10,00");
    await a.manage(id, "/publicar");
    const answers = await Promise.all(
      Array.from({ length: 30 }, (_, i) => buy(id, CARD.ok, `carga${i}@example.com`)),
    );
    const count = (status) => answers.filter((answer) => answer.status === status).length;
    check(15, `rajada ${round}: 202 e 409`, [count(202), count(409)], [5, 25]);
    if (round > 2) continue;
    await sleep(6000);
    const panel = await a.panel(id);
    check(15, `rajada ${round}: painel`, [panel[0], panel[3]], ["5", "0"]);
  }
}

async function apiErrors() {
  const body = { buyerEmail: "x@example.com", cardNumber: CARD.ok };
  for (const key of [null, "errada"]) {
    for (const [path, options] of [["/events"], ["/events/evt_x/purchases", { body }], ["/tickets/tkt_x"]]) {
      const answer = await api(path, { ...options, key });
      check(16, `401 em ${path}`, [answer.status, answer.body], [401, { error: "unauthorized" }]);
    }
  }
  const invalid = await buy("evt_x", "123");
  check(16, "cartão inválido", [invalid.status, invalid.body], [422, { error: "invalid_request" }]);
  const missing = await api("/tickets/tkt_x");
  check(16, "ingresso inexistente", [missing.status, missing.body], [404, { error: "ticket_not_found" }]);
}

await Promise.all([scenarioE1(), scenarioE3(), bursts(), apiErrors()]);
console.log(failures ? `\n${failures} verificações falharam` : "\nFluxo do avaliador: tudo certo");
process.exit(failures ? 1 : 0);
