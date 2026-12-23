import { checkIn } from "#server/checkin.ts";
import { notFound, readForm, redirect, requireRouteRole } from "#server/http.ts";

type Context = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Context): Promise<Response> {
  const user = await requireRouteRole(request, "organizer");
  if (user instanceof Response) return user;
  const { id } = await params;
  const { code } = await readForm(request, ["code"]);
  const result = await checkIn(user.id, id, code);
  return result ? redirect(`/organizador/eventos/${id}`, { checkin: result }) : notFound();
}
