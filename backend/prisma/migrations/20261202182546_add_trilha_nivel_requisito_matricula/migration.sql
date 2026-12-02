-- CreateTable
CREATE TABLE "Nivel" (
    "id" CHAR(36) NOT NULL,
    "tenantId" CHAR(36) NOT NULL,
    "eixoId" CHAR(36) NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "order" INTEGER NOT NULL,
    "ageMin" INTEGER,
    "ageMax" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Nivel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Requisito" (
    "id" CHAR(36) NOT NULL,
    "tenantId" CHAR(36) NOT NULL,
    "nivelId" CHAR(36) NOT NULL,
    "percursoId" CHAR(36) NOT NULL,
    "minAverageScore" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Requisito_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MatriculaTrilha" (
    "id" CHAR(36) NOT NULL,
    "tenantId" CHAR(36) NOT NULL,
    "personId" CHAR(36) NOT NULL,
    "eixoId" CHAR(36) NOT NULL,
    "status" "EnrollmentStatus" NOT NULL DEFAULT 'ACTIVE',
    "startsAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "endsAt" TIMESTAMP(3),
    "deletedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MatriculaTrilha_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Nivel_tenantId_idx" ON "Nivel"("tenantId");

-- CreateIndex
CREATE INDEX "Nivel_eixoId_idx" ON "Nivel"("eixoId");

-- CreateIndex
CREATE INDEX "Nivel_isActive_idx" ON "Nivel"("isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Nivel_tenantId_eixoId_name_key" ON "Nivel"("tenantId", "eixoId", "name");

-- CreateIndex
CREATE INDEX "Requisito_tenantId_idx" ON "Requisito"("tenantId");

-- CreateIndex
CREATE INDEX "Requisito_nivelId_idx" ON "Requisito"("nivelId");

-- CreateIndex
CREATE INDEX "Requisito_percursoId_idx" ON "Requisito"("percursoId");

-- CreateIndex
CREATE UNIQUE INDEX "Requisito_tenantId_nivelId_percursoId_key" ON "Requisito"("tenantId", "nivelId", "percursoId");

-- CreateIndex
CREATE INDEX "MatriculaTrilha_tenantId_idx" ON "MatriculaTrilha"("tenantId");

-- CreateIndex
CREATE INDEX "MatriculaTrilha_personId_idx" ON "MatriculaTrilha"("personId");

-- CreateIndex
CREATE INDEX "MatriculaTrilha_eixoId_idx" ON "MatriculaTrilha"("eixoId");

-- CreateIndex
CREATE INDEX "MatriculaTrilha_status_idx" ON "MatriculaTrilha"("status");

-- AddForeignKey
ALTER TABLE "Nivel" ADD CONSTRAINT "Nivel_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Nivel" ADD CONSTRAINT "Nivel_eixoId_fkey" FOREIGN KEY ("eixoId") REFERENCES "Eixo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Requisito" ADD CONSTRAINT "Requisito_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Requisito" ADD CONSTRAINT "Requisito_nivelId_fkey" FOREIGN KEY ("nivelId") REFERENCES "Nivel"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Requisito" ADD CONSTRAINT "Requisito_percursoId_fkey" FOREIGN KEY ("percursoId") REFERENCES "Percurso"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatriculaTrilha" ADD CONSTRAINT "MatriculaTrilha_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatriculaTrilha" ADD CONSTRAINT "MatriculaTrilha_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MatriculaTrilha" ADD CONSTRAINT "MatriculaTrilha_eixoId_fkey" FOREIGN KEY ("eixoId") REFERENCES "Eixo"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
