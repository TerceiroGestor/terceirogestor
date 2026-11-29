-- CreateTable
CREATE TABLE "Eixo" (
    "id" CHAR(36) NOT NULL,
    "tenantId" CHAR(36) NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Eixo_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Eixo_tenantId_idx" ON "Eixo"("tenantId");

-- CreateIndex
CREATE INDEX "Eixo_name_idx" ON "Eixo"("name");

-- CreateIndex
CREATE INDEX "Eixo_isActive_idx" ON "Eixo"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Eixo_tenantId_name_key" ON "Eixo"("tenantId", "name");

-- AddForeignKey
ALTER TABLE "Eixo" ADD CONSTRAINT "Eixo_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
