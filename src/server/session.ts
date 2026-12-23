import { createHash, randomBytes } from "node:crypto";
import { query } from "#server/db.ts";
import type { User } from "#server/users.ts";

export const SESSION_COOKIE = "catraca_session";
const MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const cookie = (value: string, maxAge: number) =>
  `${SESSION_COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`;

/** Cria a sessão e devolve o valor de Set-Cookie. */
export async function createSession(userId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await query("DELETE FROM sessions WHERE expires_at < now()");
  await query(
    "INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(secs => $3))",
    [hashToken(token), userId, MAX_AGE_SECONDS],
  );
  return cookie(token, MAX_AGE_SECONDS);
}

/** Encerra a sessão no servidor e devolve o Set-Cookie que apaga o cookie. */
export async function deleteSession(request: Request): Promise<string> {
  const token = tokenFrom(request);
  if (token) await query("DELETE FROM sessions WHERE token_hash = $1", [hashToken(token)]);
  return cookie("", 0);
}

export async function findUserByToken(token: string | undefined): Promise<User | null> {
  if (!token) return null;
  const [user] = await query<User>(
    `SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hashToken(token)],
  );
  return user ?? null;
}

function tokenFrom(request: Request): string | undefined {
  const pairs = (request.headers.get("cookie") ?? "").split(";").map((part) => part.trim().split("="));
  return pairs.find(([name]) => name === SESSION_COOKIE)?.[1];
}

export const userFromRequest = (request: Request) => findUserByToken(tokenFrom(request));
