import { query } from "#server/db.ts";

export async function GET(): Promise<Response> {
  try {
    await query("SELECT 1");
    return Response.json({ status: "ok", gateway: "simulated" });
  } catch (error) {
    console.error("health:", error);
    return Response.json({ status: "error" }, { status: 503 });
  }
}
