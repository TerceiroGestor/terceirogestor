-- CreateTable
CREATE TABLE "Conquista" (
    "id" CHAR(36) NOT NULL,
    "tenantId" CHAR(36) NOT NULL,
    "personId" CHAR(36) NOT NULL,
    "nivelId" CHAR(36) NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Conquista_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Conquista_tenantId_idx" ON "Conquista"("tenantId");

-- CreateIndex
CREATE INDEX "Conquista_personId_idx" ON "Conquista"("personId");

-- CreateIndex
CREATE INDEX "Conquista_nivelId_idx" ON "Conquista"("nivelId");

-- CreateIndex
CREATE UNIQUE INDEX "Conquista_tenantId_personId_nivelId_key" ON "Conquista"("tenantId", "personId", "nivelId");

-- AddForeignKey
ALTER TABLE "Conquista" ADD CONSTRAINT "Conquista_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conquista" ADD CONSTRAINT "Conquista_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Conquista" ADD CONSTRAINT "Conquista_nivelId_fkey" FOREIGN KEY ("nivelId") REFERENCES "Nivel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
