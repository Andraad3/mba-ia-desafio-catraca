import { requirePageRole } from "#server/auth.ts";

export default async function OrganizerPage() {
  await requirePageRole("organizer");
  return <h1>Meus eventos</h1>;
}
