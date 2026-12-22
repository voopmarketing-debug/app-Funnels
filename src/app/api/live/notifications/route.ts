import { NextResponse, after } from "next/server";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { maybeRunFlowJobs, maybeSweepAllComments, nudgeCommentAutoReplies } from "@/lib/commentAutoReply";
import { maybeRunDueAutomations } from "@/lib/automations/engine";

// Polled every few seconds by NotificationSoundPoller. A plain GET route,
// NOT a Server Action: Server Actions share the router's queue with page
// navigations, so a slow poll in flight made menu taps wait (the "stuck
// until I refresh" bug). Fetches to a route handler run independently.
export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const businessIds = (
    await prisma.membership.findMany({ where: { userId: session.user.id }, select: { businessId: true } })
  ).map((m) => m.businessId);
  // Any open tab also answers new comments that match an auto-reply rule (throttled per business).
  if (businessIds.length) after(() => nudgeCommentAutoReplies(businessIds, 60_000).catch((err) => console.error("Comment auto-replies (poll) failed:", err)));
  if (businessIds.length) after(() => maybeSweepAllComments().catch((err) => console.error("Comment sweep (poll) failed:", err)));
  // Messages of a comment conversation whose pause ("espera 1 hora") is over.
  if (businessIds.length) after(() => maybeRunFlowJobs().catch((err) => console.error("Comment flow jobs (poll) failed:", err)));
  // And continues the automations whose wait is over (at most once a minute per server), so reminders and follow-ups go out on time even when the scheduler is late.
  if (businessIds.length) after(() => maybeRunDueAutomations().catch((err) => console.error("Due automations (poll) failed:", err)));
  const count = businessIds.length
    ? await prisma.notification.count({ where: { businessId: { in: businessIds }, readAt: null } })
    : 0;
  return NextResponse.json({ count }, { headers: { "Cache-Control": "no-store" } });
}
