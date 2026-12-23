import { Message, type PageProps } from "../message.tsx";

const ERRORS = {
  nome: "Informe o seu nome",
  email: "Informe um e-mail válido",
  senha: "A senha precisa ter de 8 a 200 caracteres",
  email_em_uso: "Já existe uma conta com este e-mail",
};

export default async function SignupPage({ searchParams }: PageProps) {
  return (
    <>
      <h1>Criar conta</h1>
      <Message search={await searchParams} name="erro" texts={ERRORS} />
      <form action="/auth/cadastro" method="post" className="stack">
        <label>
          Nome
          <input name="name" required maxLength={100} autoComplete="name" />
        </label>
        <label>
          E-mail
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Senha (mínimo de 8 caracteres)
          <input name="password" type="password" required minLength={8} autoComplete="new-password" />
        </label>
        <button type="submit">Criar conta</button>
      </form>
    </>
  );
}
