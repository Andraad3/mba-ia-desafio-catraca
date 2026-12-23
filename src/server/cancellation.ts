import { withTransaction } from "#server/db.ts";
import { lockEvent } from "#server/events.ts";

/** Cancela o evento e seus ingressos em uma só transação (R11). Não há volta. */
export function cancelEvent(
  organizerId: string,
  eventId: string,
): Promise<{ error: "nao_encontrado" | "cancelado" | "nao_publicado" } | null> {
  return withTransaction(async (tx) => {
    const event = await lockEvent(tx, eventId, organizerId);
    if (!event) return { error: "nao_encontrado" };
    if (event.status === "cancelled") return { error: "cancelado" };
    const cancelled = await tx.query(
      "UPDATE events SET status = 'cancelled' WHERE id = $1 AND status = 'published'",
      [eventId],
    );
    if (cancelled.rowCount !== 1) return { error: "nao_publicado" };
    // Um só comando: se o gateway confirmar o ingresso neste instante, o PostgreSQL espera e
    // reavalia a linha com o status novo. Dois comandos poderiam deixá-lo confirmado.
    await tx.query(
      `UPDATE tickets SET status = CASE status WHEN 'pending' THEN 'cancelled' ELSE 'refunded' END
       WHERE event_id = $1 AND status IN ('pending', 'confirmed')`,
      [eventId],
    );
    return null;
  });
}
