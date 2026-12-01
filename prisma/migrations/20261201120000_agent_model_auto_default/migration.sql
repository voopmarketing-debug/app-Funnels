-- New agents answer on "auto": the economical model for small talk, the advanced one when there is money or a booking.
ALTER TABLE "AIAgent" ALTER COLUMN "model" SET DEFAULT 'auto';

-- Starter lines still on the fixed advanced model move to "auto" (their plan is priced for the economical mix).
UPDATE "AIAgent" a
SET "model" = 'auto'
FROM "Business" b
WHERE a."businessId" = b."id" AND b."planTier" = 'STARTER' AND a."model" = 'claude-sonnet-5';
