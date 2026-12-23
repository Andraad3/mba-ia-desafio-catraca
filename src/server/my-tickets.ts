import { query } from "#server/db.ts";
import type { TicketStatus } from "#server/purchase.ts";

export type MyTicket = {
  id: string;
  code: string;
  status: TicketStatus;
  eventName: string;
  startsAt: Date;
  venue: string;
};

export const TICKET_STATUS: Record<TicketStatus, string> = {
  pending: "pendente",
  confirmed: "confirmado",
  declined: "recusado",
  cancelled: "cancelado",
  refunded: "estornado",
};

/** Ingressos da conta (R09), inclusive os de eventos que já saíram da vitrine. */
export function listMyTickets(buyerId: string): Promise<MyTicket[]> {
  return query<MyTicket>(
    `SELECT t.id, t.code, t.status, e.name AS "eventName", e.starts_at AS "startsAt", e.venue
     FROM tickets t JOIN events e ON e.id = t.event_id
     WHERE t.buyer_id = $1 ORDER BY t.created_at DESC, t.id`,
    [buyerId],
  );
}
