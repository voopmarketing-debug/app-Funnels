-- CreateTable
CREATE TABLE "WebsiteOldAddress" (
    "slug" TEXT NOT NULL,
    "websiteId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WebsiteOldAddress_pkey" PRIMARY KEY ("slug")
);

-- CreateIndex
CREATE INDEX "WebsiteOldAddress_websiteId_idx" ON "WebsiteOldAddress"("websiteId");

-- AddForeignKey
ALTER TABLE "WebsiteOldAddress" ADD CONSTRAINT "WebsiteOldAddress_websiteId_fkey" FOREIGN KEY ("websiteId") REFERENCES "Website"("id") ON DELETE CASCADE ON UPDATE CASCADE;
