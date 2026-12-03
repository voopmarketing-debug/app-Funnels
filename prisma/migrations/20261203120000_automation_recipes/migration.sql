-- Ready-made automation recipes: timer-only flows that wait in the background, and which recipe built them.
ALTER TABLE "Automation" ADD COLUMN "background" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Automation" ADD COLUMN "recipe" TEXT;
