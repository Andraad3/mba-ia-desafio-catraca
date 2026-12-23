// Horário de Brasília: UTC−3 fixo, sem horário de verão.
const OFFSET = "-03:00";
const OFFSET_MS = 3 * 60 * 60 * 1000;

const price = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dateTime = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Sao_Paulo",
});

export const formatPrice = (cents: number) => price.format(cents / 100).replace(/\s/g, " ");
export const formatDateTime = (date: Date) => dateTime.format(date);

const wallClock = (date: Date) => new Date(date.getTime() - OFFSET_MS).toISOString();

/** Ex.: 2026-12-05T21:00:00-03:00 */
export const toBrasiliaIso = (date: Date) => wallClock(date).slice(0, 19) + OFFSET;

/** Valor de um campo datetime-local. */
export const toLocalInput = (date: Date) => wallClock(date).slice(0, 16);

export function parseLocalDateTime(raw: string): Date | null {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(raw)) return null;
  const date = new Date(`${raw}:00${OFFSET}`);
  // Uma data inexistente (31/02) é inválida ou vira outra data; as duas são rejeitadas.
  return !Number.isNaN(date.getTime()) && toLocalInput(date) === raw ? date : null;
}

export const toPriceInput = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");

export function parsePriceCents(raw: string): number | null {
  const text = raw.trim();
  const thousands = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(text);
  if (!thousands && !/^\d+([.,]\d{1,2})?$/.test(text)) return null;
  const [reais = "", cents = ""] = (thousands ? text.replaceAll(".", "") : text).split(/[.,]/);
  return Number(reais) * 100 + Number(cents.padEnd(2, "0"));
}
