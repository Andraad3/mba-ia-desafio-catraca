import { listEventsOnSale } from "#server/events.ts";
import { toBrasiliaIso } from "#server/format.ts";
import { partnerJson, withPartnerKey } from "#server/partner.ts";
import { availableSeats } from "#server/seats.ts";

export const GET = withPartnerKey(async () => {
  const events = await listEventsOnSale();
  return partnerJson(
    events.map((event) => ({
      id: event.id,
      name: event.name,
      startsAt: toBrasiliaIso(event.startsAt),
      priceCents: event.priceCents,
      availableSeats: availableSeats(event),
    })),
  );
});
