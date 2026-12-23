import { createHash, timingSafeEqual } from "node:crypto";
import { query } from "#server/db.ts";
import type { TicketStatus } from "#server/purchase.ts";

const sha256 = (text: string) => createHash("sha256").update(text).digest();

/** Compara em tempo constante. Sem PARTNER_API_KEY configurada, nenhuma chave é aceita. */
function hasPartnerKey(request: Request): boolean {
  const expected = process.env.PARTNER_API_KEY;
  const received = request.headers.get("x-api-key");
  // O resumo iguala os tamanhos, exigência de timingSafeEqual.
  return Boolean(expected && received) && timingSafeEqual(sha256(received ?? ""), sha256(expected ?? ""));
}

export function partnerJson(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

/** Envolve uma rota da API de parceiros: sem chave válida, responde 401 antes de ler o corpo ou o banco. */
export function withPartnerKey<Args extends unknown[]>(
  handler: (request: Request, ...args: Args) => Promise<Response>,
): (request: Request, ...args: Args) => Promise<Response> {
  return async (request, ...args) =>
    hasPartnerKey(request) ? handler(request, ...args) : partnerJson({ error: "unauthorized" }, 401);
}

type PartnerTicket = {
  ticketId: string;
  code: string;
  eventId: string;
  status: TicketStatus;
  checkedIn: boolean;
};

/** Qualquer ingresso, vendido na vitrine ou pela API. */
export async function findPartnerTicket(ticketId: string): Promise<PartnerTicket | null> {
  const [ticket] = await query<PartnerTicket>(
    `SELECT id AS "ticketId", code, event_id AS "eventId", status, checked_in_at IS NOT NULL AS "checkedIn"
     FROM tickets WHERE id = $1`,
    [ticketId],
  );
  return ticket ?? null;
}
