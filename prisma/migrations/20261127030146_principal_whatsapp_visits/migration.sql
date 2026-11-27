-- CreateEnum
CREATE TYPE "public"."Priority" AS ENUM ('HOT', 'WARM', 'COLD');

-- CreateEnum
CREATE TYPE "public"."ApprovalStatus" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'REJECTED');

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "public"."ActivityType" ADD VALUE 'WHATSAPP';
ALTER TYPE "public"."ActivityType" ADD VALUE 'APPROVAL';
ALTER TYPE "public"."ActivityType" ADD VALUE 'VISIT';

-- AlterEnum
ALTER TYPE "public"."Role" ADD VALUE 'PRINCIPAL';

-- AlterTable
ALTER TABLE "public"."Lead" ADD COLUMN     "approvalNote" TEXT,
ADD COLUMN     "approvalRequestedAt" TIMESTAMP(3),
ADD COLUMN     "approvalStatus" "public"."ApprovalStatus" NOT NULL DEFAULT 'NONE',
ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "approvedById" TEXT,
ADD COLUMN     "priority" "public"."Priority",
ADD COLUMN     "visitAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Lead_visitAt_idx" ON "public"."Lead"("visitAt");

-- CreateIndex
CREATE INDEX "Lead_approvalStatus_idx" ON "public"."Lead"("approvalStatus");
