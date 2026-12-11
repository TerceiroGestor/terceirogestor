-- AlterTable
ALTER TABLE "Role" ADD COLUMN     "internalNotes" TEXT,
ADD COLUMN     "tags" TEXT;

-- AlterTable
ALTER TABLE "Tenant" ADD COLUMN     "internalNotes" TEXT,
ADD COLUMN     "tags" TEXT;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "internalNotes" TEXT,
ADD COLUMN     "tags" TEXT;
