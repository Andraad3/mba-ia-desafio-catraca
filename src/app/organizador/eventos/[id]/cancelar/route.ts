import { cancelEvent } from "#server/cancellation.ts";
import { notFound, redirect, requireRouteRole } from "#server/http.ts";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context): Promise<Response> {
  const user = await requireRouteRole(request, "organizer");
  if (user instanceof Response) return user;
  const { id } = await params;
  const failure = await cancelEvent(user.id, id);
  if (failure?.error === "nao_encontrado") return notFound();
  return redirect(`/organizador/eventos/${id}`, failure ? { erro: failure.error } : { ok: "cancelado" });
}
