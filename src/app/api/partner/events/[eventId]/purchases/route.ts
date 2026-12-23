import { partnerJson, withPartnerKey } from "#server/partner.ts";
import { type PurchaseError, purchaseTicket } from "#server/purchase.ts";

type Context = { params: Promise<{ eventId: string }> };

const ERROR_STATUS: Record<PurchaseError, number> = {
  invalid_request: 422,
  event_not_available: 404,
  sold_out: 409,
};

export const POST = withPartnerKey(async (request, { params }: Context) => {
  const { eventId } = await params;
  // JSON quebrado ou que não é objeto fica sem os campos, e purchaseTicket responde invalid_request.
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const result = await purchaseTicket({ eventId, email: body?.buyerEmail, cardNumber: body?.cardNumber });
  if ("error" in result) return partnerJson({ error: result.error }, ERROR_STATUS[result.error]);
  const { id, code, status } = result.ticket;
  return partnerJson({ ticketId: id, code, status }, 202);
});
