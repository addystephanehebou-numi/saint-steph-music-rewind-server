-- Video captions removed (Steph's call, Dec 28).
-- DropForeignKey
ALTER TABLE "Rewind" DROP CONSTRAINT "Rewind_captionsFileId_fkey";

-- DropIndex
DROP INDEX "Rewind_captionsFileId_key";

-- AlterTable
ALTER TABLE "Rewind" DROP COLUMN "captionsFileId";

