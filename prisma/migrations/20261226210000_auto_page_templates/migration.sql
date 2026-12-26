-- AlterTable
ALTER TABLE "Website" ADD COLUMN     "autoTemplate" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "SavedPageTemplate" ADD COLUMN     "niche" TEXT,
ADD COLUMN     "shared" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "syncedAt" TIMESTAMP(3),
ADD COLUMN     "websiteId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "SavedPageTemplate_websiteId_key" ON "SavedPageTemplate"("websiteId");

-- AddForeignKey
ALTER TABLE "SavedPageTemplate" ADD CONSTRAINT "SavedPageTemplate_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE SET NULL ON UPDATE CASCADE;
