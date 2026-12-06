-- AlterTable
ALTER TABLE "User" ADD COLUMN "emailVerifiedAt" TIMESTAMP(3),
ADD COLUMN "emailVerifyTokenHash" TEXT,
ADD COLUMN "emailVerifyExpiresAt" TIMESTAMP(3);

-- Accounts that already existed keep working: they count as confirmed.
UPDATE "User" SET "emailVerifiedAt" = COALESCE("createdAt", NOW());
