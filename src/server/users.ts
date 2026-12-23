import { query } from "#server/db.ts";
import { newId } from "#server/ids.ts";
import { hashPassword, verifyPassword } from "#server/password.ts";

export type Role = "participant" | "organizer";
export type User = { id: string; name: string; email: string; role: Role };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MIN_PASSWORD_LENGTH = 8;

export function parseEmail(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && !email.includes("\0") && EMAIL.test(email) ? email : null;
}

export type SignupError = "nome" | "email" | "senha" | "email_em_uso";

export async function signUp(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ user: User } | { error: SignupError }> {
  const name = input.name.trim();
  const email = parseEmail(input.email);
  if (!name || name.length > 100) return { error: "nome" };
  if (!email) return { error: "email" };
  if (input.password.length < MIN_PASSWORD_LENGTH || input.password.length > 200) return { error: "senha" };

  const [user] = await query<User>(
    `INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, 'participant')
     ON CONFLICT (email) DO NOTHING RETURNING id, name, email, role`,
    [newId("usr"), name, email, await hashPassword(input.password)],
  );
  return user ? { user } : { error: "email_em_uso" };
}

// Comparado quando o e-mail não existe, para o tempo de resposta não revelar quais contas existem.
const dummyHash = hashPassword("conta inexistente");

export async function authenticate(rawEmail: string, password: string): Promise<User | null> {
  const [row] = await query<User & { password_hash: string }>(
    "SELECT id, name, email, role, password_hash FROM users WHERE email = $1",
    [parseEmail(rawEmail) ?? ""],
  );
  const valid = await verifyPassword(password, row?.password_hash ?? (await dummyHash));
  return row && valid ? { id: row.id, name: row.name, email: row.email, role: row.role } : null;
}
