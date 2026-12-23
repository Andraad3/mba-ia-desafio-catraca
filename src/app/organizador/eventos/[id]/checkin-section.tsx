import type { CheckInResult } from "#server/checkin.ts";
import type { Event } from "#server/events.ts";
import { Message } from "../../../message.tsx";

type Search = Record<string, string | string[] | undefined>;

const CANCELLED = "Evento cancelado";
const SUCCESS = { liberada: "Entrada liberada" } satisfies Partial<Record<CheckInResult, string>>;
const ERRORS: Record<Exclude<CheckInResult, keyof typeof SUCCESS>, string> = {
  invalido: "Ingresso inválido para este evento",
  cancelado: CANCELLED,
  nao_confirmado: "Ingresso não confirmado",
  ja_utilizado: "Ingresso já utilizado",
};

export function CheckInSection({ event, search }: { event: Event; search: Search }) {
  if (event.status === "draft") return null;
  return (
    <section>
      <h2>Check-in</h2>
      {/* Página recarregada depois do cancelamento não pode continuar anunciando a entrada. */}
      {event.status !== "cancelled" && <Message search={search} name="checkin" texts={SUCCESS} kind="ok" />}
      <Message search={search} name="checkin" texts={ERRORS} />
      {event.status === "cancelled" ? (
        // Sem repetir o texto quando ele já é o resultado do envio.
        search.checkin !== "cancelado" && <p>{CANCELLED}</p>
      ) : (
        <form action={`/organizador/eventos/${event.id}/checkin`} method="post" className="stack">
          <label>
            Código do ingresso
            <input name="code" required autoComplete="off" />
          </label>
          <button type="submit">Validar entrada</button>
        </form>
      )}
    </section>
  );
}
