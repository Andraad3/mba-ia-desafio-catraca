import { getDashboard } from "#server/dashboard.ts";
import { formatPrice } from "#server/format.ts";

export async function DashboardSection({ organizerId, eventId }: { organizerId: string; eventId: string }) {
  const dashboard = await getDashboard(organizerId, eventId);
  if (!dashboard) return null;
  const metrics = {
    Confirmados: dashboard.confirmed,
    Pendentes: dashboard.pending,
    "Check-ins": dashboard.checkedIn,
    "Vagas disponíveis": dashboard.availableSeats,
    Receita: formatPrice(dashboard.revenueCents),
    Estornados: dashboard.refunded,
  };
  return (
    <section>
      <h2>Painel</h2>
      <dl className="metrics">
        {Object.entries(metrics).map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
