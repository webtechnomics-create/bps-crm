-- AlterTable
ALTER TABLE "public"."Lead" ADD COLUMN     "city" TEXT,
ADD COLUMN     "state" TEXT;

-- CreateIndex
CREATE INDEX "Lead_state_idx" ON "public"."Lead"("state");

-- CreateIndex
CREATE INDEX "Lead_city_idx" ON "public"."Lead"("city");
