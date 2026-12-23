import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { currentUser } from "#server/auth.ts";
import "./globals.css";

export const metadata: Metadata = { title: "Catraca", description: "Ingressos para eventos pequenos" };
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="pt-BR">
      <body>
        <header>
          <Link href="/" className="brand">
            Catraca
          </Link>
          <nav>
            {user?.role === "organizer" && <Link href="/organizador">Meus eventos</Link>}
            {user?.role === "participant" && <Link href="/meus-ingressos">Meus ingressos</Link>}
            {user ? (
              <form action="/auth/sair" method="post">
                <span>{user.name}</span>
                <button type="submit" className="link">
                  Sair
                </button>
              </form>
            ) : (
              <>
                <Link href="/entrar">Entrar</Link>
                <Link href="/cadastro">Criar conta</Link>
              </>
            )}
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
