import { readdir, readFile } from "node:fs/promises";
import { closePool, withTransaction } from "#server/db.ts";

const directory = new URL("../../migrations/", import.meta.url);

await withTransaction(async (tx) => {
  await tx.query("SELECT pg_advisory_xact_lock(4242)");
  await tx.query("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY)");
  const { rows } = await tx.query<{ name: string }>("SELECT name FROM schema_migrations");
  const applied = new Set(rows.map((row) => row.name));
  for (const name of (await readdir(directory)).filter((file) => file.endsWith(".sql")).sort()) {
    if (applied.has(name)) continue;
    await tx.query(await readFile(new URL(name, directory), "utf8"));
    await tx.query("INSERT INTO schema_migrations VALUES ($1)", [name]);
    console.log(`migração aplicada: ${name}`);
  }
});
await closePool();
