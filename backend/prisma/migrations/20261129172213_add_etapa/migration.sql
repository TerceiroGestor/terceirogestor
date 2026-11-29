-- AlterTable
ALTER TABLE "ProjectAction" ADD COLUMN     "etapaId" CHAR(36);

-- CreateTable
CREATE TABLE "Etapa" (
    "id" CHAR(36) NOT NULL,
    "tenantId" CHAR(36) NOT NULL,
    "projectId" CHAR(36) NOT NULL,
    "name" TEXT NOT NULL,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Etapa_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Etapa_tenantId_idx" ON "Etapa"("tenantId");

-- CreateIndex
CREATE INDEX "Etapa_projectId_idx" ON "Etapa"("projectId");

-- CreateIndex
CREATE INDEX "ProjectAction_etapaId_idx" ON "ProjectAction"("etapaId");

-- AddForeignKey
ALTER TABLE "Etapa" ADD CONSTRAINT "Etapa_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Etapa" ADD CONSTRAINT "Etapa_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectAction" ADD CONSTRAINT "ProjectAction_etapaId_fkey" FOREIGN KEY ("etapaId") REFERENCES "Etapa"("id") ON DELETE SET NULL ON UPDATE CASCADE;
