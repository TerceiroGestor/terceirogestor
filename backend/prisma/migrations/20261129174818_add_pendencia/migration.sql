-- CreateEnum
CREATE TYPE "PendenciaTipo" AS ENUM ('PARTICIPANTE_FAIXA_VENCIDA', 'OCORRENCIA_REQUER_ATENCAO_SOCIAL');

-- CreateEnum
CREATE TYPE "PendenciaStatus" AS ENUM ('ABERTA', 'EM_ANDAMENTO', 'RESOLVIDA');

-- AlterTable
ALTER TABLE "Case" ADD COLUMN     "requiresSocialAttention" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Occurrence" ADD COLUMN     "requiresSocialAttention" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "Pendencia" (
    "id" CHAR(36) NOT NULL,
    "tenantId" CHAR(36) NOT NULL,
    "tipo" "PendenciaTipo" NOT NULL,
    "status" "PendenciaStatus" NOT NULL DEFAULT 'ABERTA',
    "entity" TEXT NOT NULL,
    "entityId" CHAR(36),
    "title" TEXT NOT NULL,
    "description" TEXT,
    "assignedToUserId" CHAR(36),
    "resolutionNotes" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pendencia_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Pendencia_tenantId_idx" ON "Pendencia"("tenantId");

-- CreateIndex
CREATE INDEX "Pendencia_entity_idx" ON "Pendencia"("entity");

-- CreateIndex
CREATE INDEX "Pendencia_entityId_idx" ON "Pendencia"("entityId");

-- CreateIndex
CREATE INDEX "Pendencia_status_idx" ON "Pendencia"("status");

-- CreateIndex
CREATE INDEX "Pendencia_assignedToUserId_idx" ON "Pendencia"("assignedToUserId");

-- AddForeignKey
ALTER TABLE "Pendencia" ADD CONSTRAINT "Pendencia_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pendencia" ADD CONSTRAINT "Pendencia_assignedToUserId_fkey" FOREIGN KEY ("assignedToUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
