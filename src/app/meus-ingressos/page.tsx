import Link from "next/link";
import { requirePageRole } from "#server/auth.ts";
import { formatDateTime } from "#server/format.ts";
import { listMyTickets, TICKET_STATUS } from "#server/my-tickets.ts";
import { Message, type PageProps } from "../message.tsx";

const SUCCESS = { comprado: "Compra recebida. Recarregue a página para ver a resposta do pagamento." };

export default async function MyTicketsPage({ searchParams }: PageProps) {
  const user = await requirePageRole("participant");
  const tickets = await listMyTickets(user.id);
  return (
    <>
      <h1>Meus ingressos</h1>
      <Message search={await searchParams} name="ok" texts={SUCCESS} kind="ok" />
      {tickets.length === 0 ? (
        <p>
          Você ainda não comprou ingressos. <Link href="/">Ver eventos</Link>
        </p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Evento</th>
              <th>Início</th>
              <th>Local</th>
              <th>Status</th>
              <th>Código</th>
            </tr>
          </thead>
          <tbody>
            {tickets.map((ticket) => (
              <tr key={ticket.id}>
                <td>{ticket.eventName}</td>
                <td>{formatDateTime(ticket.startsAt)}</td>
                <td>{ticket.venue}</td>
                <td>{TICKET_STATUS[ticket.status]}</td>
                <td>
                  <code>{ticket.code}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
