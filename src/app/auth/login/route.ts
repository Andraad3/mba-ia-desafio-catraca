import { readForm, redirect } from "#server/http.ts";
import { createSession } from "#server/session.ts";
import { authenticate } from "#server/users.ts";

export async function POST(request: Request): Promise<Response> {
  const { email, password } = await readForm(request, ["email", "password"]);
  const user = await authenticate(email, password);
  if (!user) return redirect("/entrar", { erro: "credenciais" });
  return redirect(user.role === "organizer" ? "/organizador" : "/", {}, await createSession(user.id));
}
