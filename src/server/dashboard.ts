import { query } from "#server/db.ts";
import { availableSeats, OCCUPIED_SEATS } from "#server/seats.ts";

export type Dashboard = {
  confirmed: number;
  pending: number;
  checkedIn: number;
  availableSeats: number;
  revenueCents: number;
  refunded: number;
};

type Row = Omit<Dashboard, "availableSeats" | "revenueCents"> & {
  status: string;
  capacity: number;
  occupied: number;
  revenueCents: string;
};

/** Números de R12, todos de um só retrato do banco. Nulo se o evento não existe ou é de outro organizador. */
export async function getDashboard(organizerId: string, eventId: string): Promise<Dashboard | null> {
  const [row] = await query<Row>(
    `SELECT e.status, e.capacity, ${OCCUPIED_SEATS} AS occupied,
       count(*) FILTER (WHERE sold.status = 'confirmed')::int AS confirmed,
       count(*) FILTER (WHERE sold.status = 'pending')::int AS pending,
       count(sold.checked_in_at) FILTER (WHERE sold.status = 'confirmed')::int AS "checkedIn",
       coalesce(sum(sold.price_cents) FILTER (WHERE sold.status = 'confirmed'), 0) AS "revenueCents",
       count(*) FILTER (WHERE sold.status = 'refunded')::int AS refunded
     FROM events e LEFT JOIN tickets sold ON sold.event_id = e.id
     WHERE e.id = $1 AND e.organizer_id = $2
     GROUP BY e.id`,
    [eventId, organizerId],
  );
  if (!row) return null;
  return {
    confirmed: row.confirmed,
    pending: row.pending,
    checkedIn: row.checkedIn,
    availableSeats: availableSeats(row),
    // A soma é bigint, que o driver entrega como texto; `::int` estouraria acima de R$ 21 milhões.
    revenueCents: Number(row.revenueCents),
    refunded: row.refunded,
  };
}
