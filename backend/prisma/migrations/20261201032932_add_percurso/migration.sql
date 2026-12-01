-- AlterTable
ALTER TABLE "ActionOccurrence" ADD COLUMN     "percursoId" CHAR(36);

-- CreateTable
CREATE TABLE "Percurso" (
    "id" CHAR(36) NOT NULL,
    "tenantId" CHAR(36) NOT NULL,
    "eixoId" CHAR(36) NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "sensitive" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Percurso_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OficinaPercurso" (
    "id" CHAR(36) NOT NULL,
    "tenantId" CHAR(36) NOT NULL,
    "actionId" CHAR(36) NOT NULL,
    "percursoId" CHAR(36) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OficinaPercurso_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Percurso_tenantId_idx" ON "Percurso"("tenantId");

-- CreateIndex
CREATE INDEX "Percurso_eixoId_idx" ON "Percurso"("eixoId");

-- CreateIndex
CREATE INDEX "Percurso_name_idx" ON "Percurso"("name");

-- CreateIndex
CREATE INDEX "Percurso_isActive_idx" ON "Percurso"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Percurso_tenantId_eixoId_name_key" ON "Percurso"("tenantId", "eixoId", "name");

-- CreateIndex
CREATE INDEX "OficinaPercurso_tenantId_idx" ON "OficinaPercurso"("tenantId");

-- CreateIndex
CREATE INDEX "OficinaPercurso_actionId_idx" ON "OficinaPercurso"("actionId");

-- CreateIndex
CREATE INDEX "OficinaPercurso_percursoId_idx" ON "OficinaPercurso"("percursoId");

-- CreateIndex
CREATE UNIQUE INDEX "OficinaPercurso_tenantId_actionId_percursoId_key" ON "OficinaPercurso"("tenantId", "actionId", "percursoId");

-- CreateIndex
CREATE INDEX "ActionOccurrence_percursoId_idx" ON "ActionOccurrence"("percursoId");

-- AddForeignKey
ALTER TABLE "Percurso" ADD CONSTRAINT "Percurso_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Percurso" ADD CONSTRAINT "Percurso_eixoId_fkey" FOREIGN KEY ("eixoId") REFERENCES "Eixo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OficinaPercurso" ADD CONSTRAINT "OficinaPercurso_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OficinaPercurso" ADD CONSTRAINT "OficinaPercurso_actionId_fkey" FOREIGN KEY ("actionId") REFERENCES "ProjectAction"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OficinaPercurso" ADD CONSTRAINT "OficinaPercurso_percursoId_fkey" FOREIGN KEY ("percursoId") REFERENCES "Percurso"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActionOccurrence" ADD CONSTRAINT "ActionOccurrence_percursoId_fkey" FOREIGN KEY ("percursoId") REFERENCES "Percurso"("id") ON DELETE SET NULL ON UPDATE CASCADE;
