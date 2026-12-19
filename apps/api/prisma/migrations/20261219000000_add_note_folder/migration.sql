-- AlterTable
ALTER TABLE "Note" ADD COLUMN "folder" TEXT NOT NULL DEFAULT 'General';

-- CreateIndex
CREATE INDEX "Note_userId_folder_idx" ON "Note"("userId", "folder");
