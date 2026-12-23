import { readForm, redirect } from "#server/http.ts";
import { createSession } from "#server/session.ts";
import { signUp } from "#server/users.ts";

export async function POST(request: Request): Promise<Response> {
  const result = await signUp(await readForm(request, ["name", "email", "password"]));
  if ("error" in result) return redirect("/cadastro", { erro: result.error });
  return redirect("/", {}, await createSession(result.user.id));
}
