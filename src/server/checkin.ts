import { withTransaction } from "#server/db.ts";
import { lockEvent } from "#server/events.ts";
import type { TicketStatus } from "#server/purchase.ts";

export type CheckInResult = "invalido" | "cancelado" | "nao_confirmado" | "ja_utilizado" | "liberada";

/** Avalia o código na ordem de R10. Nulo quando o evento não existe ou é de outro organizador. */
export function checkIn(
  organizerId: string,
  eventId: string,
  rawCode: string,
): Promise<CheckInResult | null> {
  const code = rawCode.trim().toUpperCase();
  return withTransaction(async (tx) => {
    const event = await lockEvent(tx, eventId, organizerId);
    if (!event) return null;
    const { rows } = await tx.query<{ id: string; status: TicketStatus }>(
      "SELECT id, status FROM tickets WHERE code = $1 AND event_id = $2",
      [code, eventId],
    );
    const ticket = rows[0];
    if (!ticket) return "invalido";
    if (event.status === "cancelled") return "cancelado";
    if (ticket.status !== "confirmed") return "nao_confirmado";
    const marked = await tx.query(
      `UPDATE tickets SET checked_in_at = now()
       WHERE id = $1 AND status = 'confirmed' AND checked_in_at IS NULL`,
      [ticket.id],
    );
    return marked.rowCount === 1 ? "liberada" : "ja_utilizado";
  });
}
