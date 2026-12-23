import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, test } from "node:test";
import { closePool, query } from "#server/db.ts";
import { requireRouteRole } from "#server/http.ts";
import { hashPassword, verifyPassword } from "#server/password.ts";
import { seed } from "#server/seed.ts";
import { createSession, deleteSession, userFromRequest } from "#server/session.ts";
import { authenticate, signUp } from "#server/users.ts";

after(closePool);

const newEmail = () => `${randomUUID()}@example.com`;
const withCookie = (setCookie: string) =>
  new Request("http://x/", { headers: { cookie: setCookie.split(";")[0] ?? "" } });

async function newUser() {
  const result = await signUp({ name: "Ana", email: newEmail(), password: "segredo123" });
  assert.ok("user" in result);
  return result.user;
}

test("senha confere só com o valor original", async () => {
  const hash = await hashPassword("segredo123");
  assert.equal(await verifyPassword("segredo123", hash), true);
  assert.equal(await verifyPassword("segredo124", hash), false);
  assert.notEqual(hash, await hashPassword("segredo123"));
});

test("cadastro cria sempre participante e recusa e-mail repetido em outra caixa", async () => {
  const user = await newUser();
  assert.equal(user.role, "participant");
  const repeated = await signUp({ name: "Bia", email: user.email.toUpperCase(), password: "segredo123" });
  assert.deepEqual(repeated, { error: "email_em_uso" });
});

test("cadastro valida os campos", async () => {
  const valid = { name: "Ana", email: newEmail(), password: "segredo123" };
  assert.deepEqual(await signUp({ ...valid, name: "  " }), { error: "nome" });
  assert.deepEqual(await signUp({ ...valid, email: "ana@" }), { error: "email" });
  assert.deepEqual(await signUp({ ...valid, password: "curta" }), { error: "senha" });
});

test("login exige a senha certa", async () => {
  const user = await newUser();
  assert.deepEqual(await authenticate(user.email, "segredo123"), user);
  assert.equal(await authenticate(user.email, "errada123"), null);
  assert.equal(await authenticate(newEmail(), "segredo123"), null);
});

test("sair encerra a sessão no servidor", async () => {
  const user = await newUser();
  const request = withCookie(await createSession(user.id));
  assert.deepEqual(await userFromRequest(request), user);
  await deleteSession(request);
  assert.equal(await userFromRequest(request), null);
});

test("sessão expirada não vale", async () => {
  const user = await newUser();
  const request = withCookie(await createSession(user.id));
  await query("UPDATE sessions SET expires_at = now() - interval '1 second' WHERE user_id = $1", [user.id]);
  assert.equal(await userFromRequest(request), null);
});

test("rota de organizador rejeita visitante e participante", async () => {
  const visitor = await requireRouteRole(new Request("http://x/"), "organizer");
  assert.ok(visitor instanceof Response);
  assert.equal(visitor.headers.get("location"), "/entrar");
  const participant = await requireRouteRole(
    withCookie(await createSession((await newUser()).id)),
    "organizer",
  );
  assert.ok(participant instanceof Response);
  assert.equal(participant.headers.get("location"), "/");
});

test("seed roda duas vezes sem duplicar e mantém os ids", async () => {
  const list = () => query("SELECT id, role FROM users WHERE email LIKE '%@catraca.test' ORDER BY email");
  await seed();
  const first = await list();
  await seed();
  assert.deepEqual(await list(), first);
  assert.deepEqual(
    first.map((row) => row.role),
    ["organizer", "organizer", "participant"],
  );
  assert.equal((await authenticate("org.a@catraca.test", "catraca123"))?.role, "organizer");
});
