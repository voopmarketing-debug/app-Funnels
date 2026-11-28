-- Broadcasts can be scheduled: they wait as SCHEDULED until scheduledAt and a scheduled job sends them.
ALTER TABLE "Broadcast" ADD COLUMN "status" TEXT NOT NULL DEFAULT 'SENT';
ALTER TABLE "Broadcast" ADD COLUMN "scheduledAt" TIMESTAMP(3);
ALTER TABLE "Broadcast" ADD COLUMN "scheduleParams" JSONB;
CREATE INDEX "Broadcast_status_scheduledAt_idx" ON "Broadcast"("status", "scheduledAt");
