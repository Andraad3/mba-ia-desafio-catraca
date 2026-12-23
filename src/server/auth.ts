import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { deniedDestination } from "#server/http.ts";
import { findUserByToken, SESSION_COOKIE } from "#server/session.ts";
import type { Role, User } from "#server/users.ts";

export async function currentUser(): Promise<User | null> {
  return findUserByToken((await cookies()).get(SESSION_COOKIE)?.value);
}

export async function requirePageRole(role: Role): Promise<User> {
  const user = await currentUser();
  const destination = deniedDestination(user, role);
  if (destination || !user) redirect(destination ?? "/entrar");
  return user;
}
