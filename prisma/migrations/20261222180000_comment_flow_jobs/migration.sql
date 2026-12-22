-- CreateTable
CREATE TABLE "CommentFlowJob" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "ruleId" TEXT NOT NULL,
    "network" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "stepIndex" INTEGER NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "runAt" TIMESTAMP(3) NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CommentFlowJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "CommentFlowJob_status_runAt_idx" ON "CommentFlowJob"("status", "runAt");

-- CreateIndex
CREATE INDEX "CommentFlowJob_businessId_idx" ON "CommentFlowJob"("businessId");

-- AddForeignKey
ALTER TABLE "CommentFlowJob" ADD CONSTRAINT "CommentFlowJob_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
