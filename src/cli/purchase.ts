// Uso: node src/cli/purchase.ts <evento> <cartão> [quantidade em paralelo]
import { closePool } from "#server/db.ts";
import { purchaseTicket } from "#server/purchase.ts";

const [eventId = "", cardNumber = "", count = "1"] = process.argv.slice(2);

await Promise.all(
  Array.from({ length: Number(count) }, async (_, index) => {
    const start = performance.now();
    const result = await purchaseTicket({ eventId, cardNumber, email: `cli${index}@example.com` });
    console.log(JSON.stringify({ ...result, ms: Math.round(performance.now() - start) }));
  }),
);
await closePool();
