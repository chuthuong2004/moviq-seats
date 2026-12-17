import { getPool } from "@/lib/db";

// Liveness + database check for the container healthcheck and uptime monitors.
export async function GET() {
  try {
    await getPool().query("SELECT 1");
    return Response.json({ status: "ok" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json(
      { status: "error", database: "unreachable" },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
