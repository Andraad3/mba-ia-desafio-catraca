import { query } from "#server/db.ts";
import { newId } from "#server/ids.ts";
import { hashPassword } from "#server/password.ts";

const PASSWORD = "catraca123";
const ACCOUNTS = [
  { name: "Organizador A", email: "org.a@catraca.test", role: "organizer" },
  { name: "Organizador B", email: "org.b@catraca.test", role: "organizer" },
  { name: "Participante Seed", email: "participante@catraca.test", role: "participant" },
];

export async function seed(): Promise<void> {
  for (const { name, email, role } of ACCOUNTS) {
    await query(
      `INSERT INTO users (id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (email) DO UPDATE
       SET name = excluded.name, password_hash = excluded.password_hash, role = excluded.role`,
      [newId("usr"), name, email, await hashPassword(PASSWORD), role],
    );
  }
}
