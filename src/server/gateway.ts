import { query } from "#server/db.ts";

export type GatewayOutcome = "approved" | "declined";

// Limites do brief com folga no máximo, para caber o intervalo entre ciclos.
const FAST = { min: 2_000, max: 4_500 };
const SLOW = { min: 30_000, max: 39_000 };
const CYCLE_MS = 250;
const BATCH_SIZE = 200;

const RULES: Record<string, { outcome: GatewayOutcome; delay: typeof FAST }> = {
  "0001": { outcome: "approved", delay: FAST },
  "0002": { outcome: "declined", delay: FAST },
  "0003": { outcome: "approved", delay: SLOW },
  "0004": { outcome: "declined", delay: SLOW },
};
const OTHER_CARDS = { outcome: "declined", delay: FAST } as const;

function delayScale(): number {
  const scale = Number(process.env.GATEWAY_DELAY_SCALE ?? "1");
  if (!Number.isFinite(scale) || scale < 0) throw new Error("GATEWAY_DELAY_SCALE inválido");
  return scale;
}

/** O que o gateway vai responder para o cartão, e daqui a quanto tempo. */
export function simulateGateway(cardNumber: string): { outcome: GatewayOutcome; delayMs: number } {
  const { outcome, delay } = RULES[cardNumber.slice(-4)] ?? OTHER_CARDS;
  return { outcome, delayMs: (delay.min + Math.random() * (delay.max - delay.min)) * delayScale() };
}

/**
 * Aplica uma resposta em um só comando. O ingresso só muda se ainda estiver pendente: resposta que
 * chega depois do cancelamento é consumida sem efeito (R11).
 */
async function applyResponse(ticketId: string): Promise<void> {
  await query(
    `WITH response AS (
       UPDATE gateway_responses SET processed_at = now()
       WHERE ticket_id = $1 AND processed_at IS NULL
       RETURNING ticket_id, outcome
     )
     UPDATE tickets t
     SET status = CASE response.outcome WHEN 'approved' THEN 'confirmed' ELSE 'declined' END
     FROM response WHERE t.id = response.ticket_id AND t.status = 'pending'`,
    [ticketId],
  );
}

export async function processDueResponses(): Promise<void> {
  const due = await query<{ ticket_id: string }>(
    `SELECT ticket_id FROM gateway_responses
     WHERE processed_at IS NULL AND respond_at <= now() ORDER BY respond_at LIMIT ${BATCH_SIZE}`,
  );
  for (const { ticket_id: ticketId } of due) {
    // Uma falha não pode segurar as outras respostas; esta volta no próximo ciclo.
    await applyResponse(ticketId).catch((error) => console.error(`gateway: ingresso ${ticketId}:`, error));
  }
}

const shared = globalThis as unknown as { catracaGatewayWorker?: boolean };

export function startGatewayWorker(): void {
  if (shared.catracaGatewayWorker) return;
  shared.catracaGatewayWorker = true;
  const cycle = async () => {
    await processDueResponses().catch((error) => console.error("gateway:", error));
    setTimeout(cycle, CYCLE_MS);
  };
  void cycle();
}
