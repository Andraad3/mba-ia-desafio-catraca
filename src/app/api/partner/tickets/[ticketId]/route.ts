import { findPartnerTicket, partnerJson, withPartnerKey } from "#server/partner.ts";

type Context = { params: Promise<{ ticketId: string }> };

export const GET = withPartnerKey(async (_request, { params }: Context) => {
  const ticket = await findPartnerTicket((await params).ticketId);
  return ticket ? partnerJson(ticket) : partnerJson({ error: "ticket_not_found" }, 404);
});
