import { readForm, redirect, requireRouteRole } from "#server/http.ts";
import { purchaseTicket } from "#server/purchase.ts";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context): Promise<Response> {
  const user = await requireRouteRole(request, "participant");
  if (user instanceof Response) return user;
  const { id } = await params;
  const { cardNumber } = await readForm(request, ["cardNumber"]);
  const result = await purchaseTicket({
    eventId: id,
    email: user.email,
    cardNumber: cardNumber.replace(/\s/g, ""),
    buyerId: user.id,
  });
  if ("ticket" in result) return redirect("/meus-ingressos", { ok: "comprado" });
  // O cartão é validado antes do evento: aqui o id ainda pode ser qualquer texto da URL.
  const page = result.error === "event_not_available" ? "/" : `/eventos/${encodeURIComponent(id)}`;
  return redirect(page, { erro: result.error });
}
