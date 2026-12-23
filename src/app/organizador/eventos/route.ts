import { createEvent, EVENT_FIELDS } from "#server/events.ts";
import { readForm, redirect, requireRouteRole } from "#server/http.ts";

export async function POST(request: Request): Promise<Response> {
  const user = await requireRouteRole(request, "organizer");
  if (user instanceof Response) return user;
  const form = await readForm(request, EVENT_FIELDS);
  const result = await createEvent(user.id, form);
  if ("error" in result) return redirect("/organizador/eventos/novo", { ...form, erro: result.error });
  return redirect(`/organizador/eventos/${result.id}`);
}
