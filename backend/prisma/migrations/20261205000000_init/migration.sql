-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Category" (
    "CategoryCode" VARCHAR(20) NOT NULL,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("CategoryCode")
);

-- CreateTable
CREATE TABLE "Subcategory" (
    "SubCategoryCode" VARCHAR(30) NOT NULL,
    "CategoryCode" TEXT NOT NULL,

    CONSTRAINT "Subcategory_pkey" PRIMARY KEY ("SubCategoryCode")
);

-- CreateTable
CREATE TABLE "Product" (
    "id" SERIAL NOT NULL,
    "SourceId" INTEGER,
    "UpcDescription" VARCHAR(1000) NOT NULL,
    "UpcCode" VARCHAR(12) NOT NULL,
    "SubCategoryCode" TEXT NOT NULL,
    "DateAdded" TIMESTAMPTZ NOT NULL,
    "UpdatedDate" TIMESTAMPTZ NOT NULL,
    "AddedBy" VARCHAR(255) NOT NULL,
    "ModifiedBy" VARCHAR(255) NOT NULL,

    CONSTRAINT "Product_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "Username" VARCHAR(255) NOT NULL,
    "Password" VARCHAR(255) NOT NULL,
    "Role" VARCHAR(20) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportBatch" (
    "id" SERIAL NOT NULL,
    "FileName" VARCHAR(255) NOT NULL,
    "Sha256" VARCHAR(64) NOT NULL,
    "TotalRead" INTEGER NOT NULL,
    "TotalLoaded" INTEGER NOT NULL,
    "TotalQuarantine" INTEGER NOT NULL,
    "StartedAt" TIMESTAMPTZ NOT NULL,
    "FinishedAt" TIMESTAMPTZ NOT NULL,
    "Status" VARCHAR(20) NOT NULL,

    CONSTRAINT "ImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportQuarantine" (
    "id" SERIAL NOT NULL,
    "BatchId" INTEGER NOT NULL,
    "LineNumber" INTEGER NOT NULL,
    "SourceId" INTEGER,
    "RawLine" TEXT NOT NULL,
    "Reasons" TEXT NOT NULL,
    "Warnings" TEXT,

    CONSTRAINT "ImportQuarantine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Subcategory_CategoryCode_idx" ON "Subcategory"("CategoryCode");

-- CreateIndex
CREATE UNIQUE INDEX "Product_UpcCode_key" ON "Product"("UpcCode");

-- CreateIndex
CREATE INDEX "Product_SubCategoryCode_idx" ON "Product"("SubCategoryCode");

-- CreateIndex
CREATE UNIQUE INDEX "User_Username_key" ON "User"("Username");

-- CreateIndex
CREATE INDEX "ImportQuarantine_BatchId_idx" ON "ImportQuarantine"("BatchId");

-- AddForeignKey
ALTER TABLE "Subcategory" ADD CONSTRAINT "Subcategory_CategoryCode_fkey" FOREIGN KEY ("CategoryCode") REFERENCES "Category"("CategoryCode") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Product" ADD CONSTRAINT "Product_SubCategoryCode_fkey" FOREIGN KEY ("SubCategoryCode") REFERENCES "Subcategory"("SubCategoryCode") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportQuarantine" ADD CONSTRAINT "ImportQuarantine_BatchId_fkey" FOREIGN KEY ("BatchId") REFERENCES "ImportBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

