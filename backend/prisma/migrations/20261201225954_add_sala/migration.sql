-- AlterTable
ALTER TABLE "ActionOccurrence" ADD COLUMN     "salaId" CHAR(36);

-- CreateTable
CREATE TABLE "Sala" (
    "id" CHAR(36) NOT NULL,
    "tenantId" CHAR(36) NOT NULL,
    "name" TEXT NOT NULL,
    "capacity" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Sala_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Sala_tenantId_idx" ON "Sala"("tenantId");

-- CreateIndex
CREATE INDEX "Sala_name_idx" ON "Sala"("name");

-- CreateIndex
CREATE INDEX "Sala_isActive_idx" ON "Sala"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Sala_tenantId_name_key" ON "Sala"("tenantId", "name");

-- CreateIndex
CREATE INDEX "ActionOccurrence_salaId_idx" ON "ActionOccurrence"("salaId");

-- AddForeignKey
ALTER TABLE "Sala" ADD CONSTRAINT "Sala_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActionOccurrence" ADD CONSTRAINT "ActionOccurrence_salaId_fkey" FOREIGN KEY ("salaId") REFERENCES "Sala"("id") ON DELETE SET NULL ON UPDATE CASCADE;
