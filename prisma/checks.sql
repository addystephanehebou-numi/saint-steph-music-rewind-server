-- Paste into the first migration: npx prisma migrate dev --create-only, add this, then migrate dev.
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
