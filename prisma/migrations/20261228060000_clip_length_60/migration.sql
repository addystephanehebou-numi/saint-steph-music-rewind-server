-- Demo clips can run up to 60 seconds (was 30).
ALTER TABLE "SongDemo" DROP CONSTRAINT clip_length;
ALTER TABLE "SongDemo" ADD CONSTRAINT clip_length CHECK ("duration" BETWEEN 1 AND 60);
