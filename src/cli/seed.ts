import { closePool } from "#server/db.ts";
import { seed } from "#server/seed.ts";

await seed();
await closePool();
console.log("seed: dois organizadores e um participante");
