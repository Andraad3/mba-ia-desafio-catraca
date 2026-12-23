/** Vagas ocupadas (R05) do evento de alias `e`: pendentes mais confirmados. */
export const OCCUPIED_SEATS = `(SELECT count(*)::int FROM tickets t
  WHERE t.event_id = e.id AND t.status IN ('pending', 'confirmed'))`;

/** Vagas disponíveis (R05): zero em evento cancelado. */
export function availableSeats(event: { status: string; capacity: number; occupied: number }): number {
  return event.status === "cancelled" ? 0 : Math.max(0, event.capacity - event.occupied);
}
