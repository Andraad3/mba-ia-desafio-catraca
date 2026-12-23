import { type Db, withTransaction } from "#server/db.ts";
import { lockEvent } from "#server/events.ts";
import { simulateGateway } from "#server/gateway.ts";
import { newId, randomString } from "#server/ids.ts";
import { availableSeats } from "#server/seats.ts";
import { parseEmail } from "#server/users.ts";

export type TicketStatus = "pending" | "confirmed" | "declined" | "cancelled" | "refunded";
export type PurchaseError = "invalid_request" | "event_not_available" | "sold_out";
export type PurchasedTicket = { id: string; code: string; status: TicketStatus };

/** Sem 0, 1, I, O e Z, que se confundem na leitura. */
const CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXY";
const CODE_LENGTH = 8;

export async function purchaseTicket(input: {
  eventId: string;
  email: unknown;
  cardNumber: unknown;
  buyerId?: string;
}): Promise<{ ticket: PurchasedTicket } | { error: PurchaseError }> {
  const { eventId, cardNumber, buyerId = null } = input;
  const email = parseEmail(input.email);
  if (!email || typeof cardNumber !== "string" || !/^\d{16}$/.test(cardNumber)) {
    return { error: "invalid_request" };
  }

  return withTransaction(async (tx) => {
    // Da trava até o commit, nenhuma outra compra deste evento conta vagas (R07).
    const event = await lockEvent(tx, eventId);
    if (event?.status !== "published") return { error: "event_not_available" };
    if (availableSeats(event) < 1) return { error: "sold_out" };

    const ticket = await insertTicket(tx, [eventId, buyerId, email, event.priceCents]);
    const { outcome, delayMs } = simulateGateway(cardNumber);
    // clock_timestamp: now() é o início da transação, anterior à espera pela trava.
    await tx.query(
      `INSERT INTO gateway_responses (ticket_id, outcome, respond_at)
       VALUES ($1, $2, clock_timestamp() + make_interval(secs => $3))`,
      [ticket.id, outcome, delayMs / 1000],
    );
    return { ticket };
  });
}

async function insertTicket(
  tx: Db,
  values: [eventId: string, buyerId: string | null, email: string, priceCents: number],
): Promise<PurchasedTicket> {
  for (;;) {
    const { rows } = await tx.query<PurchasedTicket>(
      `INSERT INTO tickets (id, code, event_id, buyer_id, buyer_email, price_cents)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (code) DO NOTHING RETURNING id, code, status`,
      [newId("tkt"), randomString(CODE_ALPHABET, CODE_LENGTH), ...values],
    );
    // Sem linha, o código sorteado já existia: sorteia outro.
    if (rows[0]) return rows[0];
  }
}
