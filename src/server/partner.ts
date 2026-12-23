import { createHash, timingSafeEqual } from "node:crypto";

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
