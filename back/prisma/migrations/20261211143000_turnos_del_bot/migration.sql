-- AlterEnum
ALTER TYPE "OrigenTurno" ADD VALUE 'bot';

-- AlterTable
ALTER TABLE "Turno" ADD COLUMN     "charlaId" INTEGER;

-- CreateIndex
CREATE INDEX "Turno_charlaId_idx" ON "Turno"("charlaId");

-- AddForeignKey
ALTER TABLE "Turno" ADD CONSTRAINT "Turno_charlaId_fkey" FOREIGN KEY ("charlaId") REFERENCES "Charla"("id") ON DELETE SET NULL ON UPDATE CASCADE;

