type Search = Record<string, string | string[] | undefined>;

/** Converte um código da URL em texto de uma tabela fixa. Código desconhecido não exibe nada. */
export function Message({
  search,
  name,
  texts,
  kind = "error",
}: {
  search: Search;
  name: string;
  texts: Record<string, string>;
  kind?: "error" | "ok";
}) {
  const code = search[name];
  if (typeof code !== "string" || !Object.hasOwn(texts, code)) return null;
  return (
    <p role={kind === "error" ? "alert" : "status"} className={`message ${kind}`}>
      {texts[code]}
    </p>
  );
}

export type PageProps<P = object> = { params: Promise<P>; searchParams: Promise<Search> };
