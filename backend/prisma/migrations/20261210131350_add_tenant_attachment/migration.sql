-- CreateTable
CREATE TABLE "TenantAttachment" (
    "id" CHAR(36) NOT NULL,
    "tenantId" CHAR(36) NOT NULL,
    "uploadedByUserId" CHAR(36),
    "label" TEXT NOT NULL,
    "filePath" TEXT NOT NULL,
    "mimeType" TEXT,
    "fileSizeBytes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TenantAttachment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TenantAttachment_tenantId_createdAt_idx" ON "TenantAttachment"("tenantId", "createdAt");

-- CreateIndex
CREATE INDEX "TenantAttachment_uploadedByUserId_idx" ON "TenantAttachment"("uploadedByUserId");

-- AddForeignKey
ALTER TABLE "TenantAttachment" ADD CONSTRAINT "TenantAttachment_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TenantAttachment" ADD CONSTRAINT "TenantAttachment_uploadedByUserId_fkey" FOREIGN KEY ("uploadedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
