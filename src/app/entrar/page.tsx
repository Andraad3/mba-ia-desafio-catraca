import Link from "next/link";
import { Message, type PageProps } from "../message.tsx";

export default async function LoginPage({ searchParams }: PageProps) {
  return (
    <>
      <h1>Entrar</h1>
      <Message search={await searchParams} name="erro" texts={{ credenciais: "E-mail ou senha inválidos" }} />
      <form action="/auth/login" method="post" className="stack">
        <label>
          E-mail
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Senha
          <input name="password" type="password" required autoComplete="current-password" />
        </label>
        <button type="submit">Entrar</button>
      </form>
      <p>
        Ainda não tem conta? <Link href="/cadastro">Criar conta</Link>
      </p>
    </>
  );
}
