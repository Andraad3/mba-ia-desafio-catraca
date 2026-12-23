import type { EventStatus } from "#server/events.ts";

export const EVENT_STATUS: Record<EventStatus, string> = {
  draft: "Rascunho",
  published: "Publicado",
  cancelled: "Cancelado",
};
