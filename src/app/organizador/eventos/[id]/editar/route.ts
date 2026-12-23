import { EVENT_FIELDS, updateEvent } from "#server/events.ts";
import { notFound, readForm, redirect, requireRouteRole } from "#server/http.ts";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context): Promise<Response> {
  const user = await requireRouteRole(request, "organizer");
  if (user instanceof Response) return user;
  const { id } = await params;
  const form = await readForm(request, EVENT_FIELDS);
  const failure = await updateEvent(user.id, id, form);
  if (failure?.error === "nao_encontrado") return notFound();
  const page = `/organizador/eventos/${id}`;
  return failure ? redirect(page, { ...form, erro: failure.error }) : redirect(page, { ok: "salvo" });
}
