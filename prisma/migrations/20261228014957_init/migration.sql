-- CreateEnum
CREATE TYPE "Gender" AS ENUM ('male', 'female');

-- CreateEnum
CREATE TYPE "ArtistRole" AS ENUM ('artist', 'producer', 'songwriter');

-- CreateEnum
CREATE TYPE "Position" AS ENUM ('PG', 'SG', 'SF', 'PF', 'C');

-- CreateEnum
CREATE TYPE "ZodiacSign" AS ENUM ('aries', 'taurus', 'gemini', 'cancer', 'leo', 'virgo', 'libra', 'scorpio', 'sagittarius', 'capricorn', 'aquarius', 'pisces');

-- CreateEnum
CREATE TYPE "PhotoKind" AS ENUM ('cover', 'favorite');

-- CreateEnum
CREATE TYPE "EventType" AS ENUM ('opened', 'card_seen', 'finished');

-- CreateEnum
CREATE TYPE "CardType" AS ENUM ('cover', 'stats', 'demos', 'identity', 'favorites', 'next_chapter', 'video');

-- CreateTable
CREATE TABLE "Artist" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "gender" "Gender" NOT NULL,
    "role" "ArtistRole" NOT NULL,
    "hairstyle" TEXT NOT NULL,
    "skinTone" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Artist_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rewind" (
    "id" UUID NOT NULL,
    "artistId" UUID NOT NULL,
    "year" INTEGER NOT NULL DEFAULT 2026,
    "openingHeadline" TEXT NOT NULL,
    "heroStatLabel" TEXT,
    "heroStatValue" TEXT,
    "firstDay" DATE,
    "mood" TEXT,
    "signatureKey" TEXT,
    "signatureTempoRangeStart" INTEGER,
    "signatureTempoRangeEnd" INTEGER,
    "busiestMonth" TEXT,
    "firstRecordTitle" TEXT,
    "oneLinerAboutHours" TEXT,
    "overallRating" INTEGER NOT NULL,
    "attribute1Rating" INTEGER NOT NULL,
    "attribute2Rating" INTEGER NOT NULL,
    "attribute3Rating" INTEGER NOT NULL,
    "attribute4Rating" INTEGER NOT NULL,
    "attribute5Rating" INTEGER NOT NULL,
    "playerBuild" TEXT NOT NULL,
    "playerPosition" "Position" NOT NULL,
    "height" TEXT NOT NULL,
    "signatureSkillGift" TEXT NOT NULL,
    "sunSign" "ZodiacSign" NOT NULL,
    "sunSignDescription" TEXT NOT NULL DEFAULT 'Core style',
    "moonSign" "ZodiacSign" NOT NULL,
    "moonSignDescription" TEXT NOT NULL DEFAULT 'Songwriting soul',
    "risingSign" "ZodiacSign" NOT NULL,
    "risingSignDescription" TEXT NOT NULL DEFAULT 'Brand',
    "favoriteLyric" TEXT,
    "favoriteCreativeMoment" TEXT,
    "funnyMoment" TEXT,
    "nextChapterCTA" TEXT NOT NULL,
    "videoFileId" UUID,
    "captionsFileId" UUID,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Rewind_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "File" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "size" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "File_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SongDemo" (
    "id" UUID NOT NULL,
    "rewindId" UUID NOT NULL,
    "fileId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "note" TEXT,
    "duration" INTEGER NOT NULL,

    CONSTRAINT "SongDemo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Photo" (
    "id" UUID NOT NULL,
    "rewindId" UUID NOT NULL,
    "kind" "PhotoKind" NOT NULL,
    "fileId" UUID,
    "caption" TEXT,

    CONSTRAINT "Photo_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" UUID NOT NULL,
    "rewindId" UUID NOT NULL,
    "type" "EventType" NOT NULL,
    "cardType" "CardType",
    "sessionId" UUID NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Rewind_videoFileId_key" ON "Rewind"("videoFileId");

-- CreateIndex
CREATE UNIQUE INDEX "Rewind_captionsFileId_key" ON "Rewind"("captionsFileId");

-- CreateIndex
CREATE UNIQUE INDEX "Rewind_artistId_year_key" ON "Rewind"("artistId", "year");

-- CreateIndex
CREATE UNIQUE INDEX "File_storageKey_key" ON "File"("storageKey");

-- CreateIndex
CREATE UNIQUE INDEX "SongDemo_fileId_key" ON "SongDemo"("fileId");

-- CreateIndex
CREATE UNIQUE INDEX "SongDemo_rewindId_rank_key" ON "SongDemo"("rewindId", "rank");

-- CreateIndex
CREATE UNIQUE INDEX "Photo_fileId_key" ON "Photo"("fileId");

-- CreateIndex
CREATE UNIQUE INDEX "Photo_rewindId_kind_key" ON "Photo"("rewindId", "kind");

-- CreateIndex
CREATE INDEX "Event_rewindId_createdAt_idx" ON "Event"("rewindId", "createdAt");

-- AddForeignKey
ALTER TABLE "Rewind" ADD CONSTRAINT "Rewind_artistId_fkey" FOREIGN KEY ("artistId") REFERENCES "Artist"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rewind" ADD CONSTRAINT "Rewind_videoFileId_fkey" FOREIGN KEY ("videoFileId") REFERENCES "File"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rewind" ADD CONSTRAINT "Rewind_captionsFileId_fkey" FOREIGN KEY ("captionsFileId") REFERENCES "File"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SongDemo" ADD CONSTRAINT "SongDemo_rewindId_fkey" FOREIGN KEY ("rewindId") REFERENCES "Rewind"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SongDemo" ADD CONSTRAINT "SongDemo_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Photo" ADD CONSTRAINT "Photo_rewindId_fkey" FOREIGN KEY ("rewindId") REFERENCES "Rewind"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Photo" ADD CONSTRAINT "Photo_fileId_fkey" FOREIGN KEY ("fileId") REFERENCES "File"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Event" ADD CONSTRAINT "Event_rewindId_fkey" FOREIGN KEY ("rewindId") REFERENCES "Rewind"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Database rules (prisma/checks.sql)
ALTER TABLE "Rewind"
  ADD CONSTRAINT overall_range CHECK ("overallRating" BETWEEN 92 AND 99),
  ADD CONSTRAINT attribute_range CHECK (
    "attribute1Rating" BETWEEN 88 AND 99 AND "attribute2Rating" BETWEEN 88 AND 99 AND
    "attribute3Rating" BETWEEN 88 AND 99 AND "attribute4Rating" BETWEEN 88 AND 99 AND
    "attribute5Rating" BETWEEN 88 AND 99),
  ADD CONSTRAINT tempo_order CHECK (
    "signatureTempoRangeEnd" IS NULL OR "signatureTempoRangeEnd" >= "signatureTempoRangeStart");
ALTER TABLE "SongDemo"
  ADD CONSTRAINT rank_range CHECK ("rank" BETWEEN 1 AND 8),
  ADD CONSTRAINT clip_length CHECK ("duration" BETWEEN 1 AND 30);
ALTER TABLE "Photo"
  ADD CONSTRAINT photo_has_content CHECK ("fileId" IS NOT NULL OR ("kind" = 'favorite' AND "caption" IS NOT NULL));
ALTER TABLE "Event"
  ADD CONSTRAINT card_only_on_card_seen CHECK (("type" = 'card_seen') = ("cardType" IS NOT NULL));
