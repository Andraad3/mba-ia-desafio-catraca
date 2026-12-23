import { redirect } from "#server/http.ts";
import { deleteSession } from "#server/session.ts";

export async function POST(request: Request): Promise<Response> {
  return redirect("/", {}, await deleteSession(request));
}
