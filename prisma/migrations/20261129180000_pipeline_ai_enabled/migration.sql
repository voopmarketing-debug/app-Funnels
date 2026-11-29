-- Per funnel switch: when false, the AI agent stays silent on the conversations of that funnel.
ALTER TABLE "Pipeline" ADD COLUMN "aiEnabled" BOOLEAN NOT NULL DEFAULT true;
