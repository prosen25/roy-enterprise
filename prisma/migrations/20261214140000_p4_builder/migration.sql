-- AlterTable
ALTER TABLE "CartItem" ADD COLUMN     "packConfigId" TEXT,
ALTER COLUMN "productId" DROP NOT NULL;

-- AlterTable
ALTER TABLE "OrderItem" ADD COLUMN     "packConfigId" TEXT;

-- CreateTable
CREATE TABLE "BuilderCellOption" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "chemistry" "Chemistry" NOT NULL,
    "prismatic" BOOLEAN NOT NULL DEFAULT false,
    "nominalV" DECIMAL(5,2) NOT NULL,
    "capacityAh" DECIMAL(7,2) NOT NULL,
    "maxA" INTEGER NOT NULL,
    "weightG" INTEGER NOT NULL,
    "costRupees" INTEGER NOT NULL,
    "widthMm" INTEGER NOT NULL,
    "depthMm" INTEGER NOT NULL,
    "heightMm" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BuilderCellOption_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BuilderPricing" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "inputs" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BuilderPricing_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PackConfig" (
    "id" TEXT NOT NULL,
    "shareCode" TEXT NOT NULL,
    "userId" TEXT,
    "cellOptionId" TEXT NOT NULL,
    "series" INTEGER NOT NULL,
    "parallel" INTEGER NOT NULL,
    "targetA" DOUBLE PRECISION NOT NULL,
    "bmsA" INTEGER NOT NULL,
    "bmsType" TEXT NOT NULL,
    "casing" TEXT NOT NULL,
    "connector" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PackConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "BuilderCellOption_code_key" ON "BuilderCellOption"("code");

-- CreateIndex
CREATE UNIQUE INDEX "PackConfig_shareCode_key" ON "PackConfig"("shareCode");

-- CreateIndex
CREATE INDEX "PackConfig_userId_createdAt_idx" ON "PackConfig"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CartItem_cartId_packConfigId_key" ON "CartItem"("cartId", "packConfigId");

-- AddForeignKey
ALTER TABLE "CartItem" ADD CONSTRAINT "CartItem_packConfigId_fkey" FOREIGN KEY ("packConfigId") REFERENCES "PackConfig"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderItem" ADD CONSTRAINT "OrderItem_packConfigId_fkey" FOREIGN KEY ("packConfigId") REFERENCES "PackConfig"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackConfig" ADD CONSTRAINT "PackConfig_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackConfig" ADD CONSTRAINT "PackConfig_cellOptionId_fkey" FOREIGN KEY ("cellOptionId") REFERENCES "BuilderCellOption"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

