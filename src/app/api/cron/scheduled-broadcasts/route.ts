import { runDueBroadcasts } from "@/lib/broadcastRunner";
import { safeEqual } from "@/lib/crypto";

// Sends the broadcasts that were programmed for "later" once their time has come. Called by the GitHub scheduled
// job (every 10 minutes, see .github/workflows/scheduled-jobs.yml) with the same CRON_SECRET check as the other jobs.
export const maxDuration = 300;

export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("CRON_SECRET is not set — refusing to send scheduled broadcasts.");
    return new Response("Not configured", { status: 500 });
  }
  const authorization = request.headers.get("authorization");
  if (!authorization || !safeEqual(authorization, `Bearer ${secret}`)) {
    return new Response("Unauthorized", { status: 401 });
  }
  return Response.json(await runDueBroadcasts());
}
