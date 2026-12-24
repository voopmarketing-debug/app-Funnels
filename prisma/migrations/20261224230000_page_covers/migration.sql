-- CreateTable
CREATE TABLE "PageCover" (
    "key" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "ratio" DOUBLE PRECISION NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PageCover_pkey" PRIMARY KEY ("key")
);
