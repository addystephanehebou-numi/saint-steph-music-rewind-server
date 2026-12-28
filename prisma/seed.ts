// Seeds one sample artist (the "Elysia" fixture from the design) with real files in S3, then prints the link.
// Run: npx prisma db seed. Safe to run twice: if Elysia already has a 2026 Rewind, it only prints the link.
// The sample media comes from the frontend repo's public/sample (local only, never committed).
import { readFileSync, statSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { db, closeDb } from '../src/db.js';
import { env } from '../src/env.js';
import { putObject, storageKey } from '../src/s3.js';

const SAMPLE = resolve(process.env.SAMPLE_DIR ?? '../saint-steph-music-rewind-client-web/public/sample');

async function upload(file: string, type: string, ext: string) {
  const id = randomUUID();
  const key = storageKey(id, ext);
  const path = resolve(SAMPLE, file);
  await putObject(key, readFileSync(path), type);
  return db().file.create({ data: { id, name: file, storageKey: key, type, size: statSync(path).size } });
}

async function main() {
  const existing = await db().rewind.findFirst({ where: { year: 2026, artist: { name: 'Elysia' } }, select: { id: true } });
  if (existing) {
    console.log(`Elysia is already seeded: ${env.SITE_URL}/${existing.id}`);
    return;
  }

  const [cover, d1, d2, d3, video, captions] = await Promise.all([
    upload('cover.webp', 'image/webp', 'webp'),
    upload('demo-1.m4a', 'audio/mp4', 'm4a'),
    upload('demo-2.m4a', 'audio/mp4', 'm4a'),
    upload('demo-3.m4a', 'audio/mp4', 'm4a'),
    upload('video.mp4', 'video/mp4', 'mp4'),
    upload('video.vtt', 'text/vtt', 'vtt'),
  ]);
  // A file row belongs to one demo, so demos 4 and 5 get their own copies.
  const [d4, d5] = await Promise.all([upload('demo-1.m4a', 'audio/mp4', 'm4a'), upload('demo-2.m4a', 'audio/mp4', 'm4a')]);

  const artist = await db().artist.create({ data: { name: 'Elysia', gender: 'female', role: 'artist', hairstyle: 'braids', skinTone: 'tone4' } });
  const rewind = await db().rewind.create({
    data: {
      artistId: artist.id,
      openingHeadline: 'We locked tf in',
      heroStatLabel: 'In the room together', heroStatValue: '42 hrs', firstDay: new Date('2026-03-14T00:00:00Z'),
      mood: 'Late night', signatureKey: 'F# minor', signatureTempoRangeStart: 92, signatureTempoRangeEnd: 92,
      busiestMonth: 'March', firstRecordTitle: 'Sample title', oneLinerAboutHours: 'One line from Steph about these hours',
      overallRating: 94, attribute1Rating: 96, attribute2Rating: 91, attribute3Rating: 97, attribute4Rating: 89, attribute5Rating: 93,
      playerBuild: 'Floor General', playerPosition: 'PG', height: `5'7"`, signatureSkillGift: 'Fire Vocals',
      sunSign: 'leo', moonSign: 'pisces', risingSign: 'cancer',
      favoriteLyric: "The line you couldn't stop singing", favoriteCreativeMoment: 'The idea that changed the song',
      funnyMoment: 'The thing that happened',
      nextChapterCTA: 'Your one line about what we make next',
      videoFileId: video.id, captionsFileId: captions.id,
      demos: {
        create: [
          { fileId: d1.id, rank: 1, title: 'Sample demo one', note: 'Why this one won', duration: 24 },
          { fileId: d2.id, rank: 2, title: 'Sample demo two', duration: 24 },
          { fileId: d3.id, rank: 3, title: 'Sample demo three', note: 'A note', duration: 24 },
          { fileId: d4.id, rank: 4, title: 'Sample demo four', duration: 24 },
          { fileId: d5.id, rank: 5, title: 'Sample demo five', duration: 24 },
        ],
      },
      photos: { create: [{ kind: 'cover', fileId: cover.id }, { kind: 'favorite', caption: 'Favorite moment' }] },
    },
  });
  console.log(`Seeded Elysia: ${env.SITE_URL}/${rewind.id}`);
}

main()
  .catch((e) => { console.error(e instanceof Error ? e.message : e); process.exitCode = 1; })
  .finally(closeDb);
