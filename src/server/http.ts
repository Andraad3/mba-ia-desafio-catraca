import { userFromRequest } from "#server/session.ts";
import type { Role, User } from "#server/users.ts";

/** Redirect 303 relativo: dentro do container, a URL da requisição não é a que o navegador usa. */
export function redirect(path: string, params: Record<string, string> = {}, setCookie?: string): Response {
  const search = new URLSearchParams(params).toString();
  const headers = new Headers({ Location: search ? `${path}?${search}` : path });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return new Response(null, { status: 303, headers });
}

/** Para onde vai quem não tem o papel exigido. Nulo quando o acesso é permitido. */
export function deniedDestination(user: User | null, role: Role): string | null {
  if (!user) return "/entrar";
  if (user.role === role) return null;
  return user.role === "organizer" ? "/organizador" : "/";
}

export async function requireRouteRole(request: Request, role: Role): Promise<User | Response> {
  const user = await userFromRequest(request);
  const destination = deniedDestination(user, role);
  return destination || !user ? redirect(destination ?? "/entrar") : user;
}

/** Lê os campos de texto do formulário; ausentes e arquivos viram texto vazio. */
export async function readForm<K extends string>(
  request: Request,
  fields: readonly K[],
): Promise<Record<K, string>> {
  const form = await request.formData().catch(() => new FormData());
  const entries = fields.map((field) => {
    const value = form.get(field);
    return [field, typeof value === "string" ? value.replaceAll("\0", "") : ""];
  });
  return Object.fromEntries(entries);
}

export const notFound = () => new Response("Evento não encontrado", { status: 404 });
