-- CreateTable
CREATE TABLE "ClassLead" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "conversationId" TEXT,
    "watchedSeconds" INTEGER NOT NULL DEFAULT 0,
    "reachedGateAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ClassLead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ClassLead_code_key" ON "ClassLead"("code");

-- CreateIndex
CREATE INDEX "ClassLead_email_idx" ON "ClassLead"("email");
