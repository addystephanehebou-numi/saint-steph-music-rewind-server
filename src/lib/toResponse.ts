import type { RewindResponse } from './rewind.types.js';
import type { Hairstyle, SkinTone } from './rewind.constants.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PLAYBACK_SECONDS, signGet } from '../s3.js';

/** Everything GET /api/rewinds/:id needs, in one query. */
export const rewindInclude = {
  artist: true,
  demos: { include: { file: true }, orderBy: { rank: 'asc' } },
  photos: { include: { file: true } },
  videoFile: true,
  captionsFile: true,
} as const satisfies Prisma.RewindInclude;

export type RewindRow = Prisma.RewindGetPayload<{ include: typeof rewindInclude }>;

const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);

/**
 * The only shape of artist data that ever leaves the server publicly.
 * Built field by field so nothing else (gender, role, artistId, storage keys) can slip through.
 */
export async function toResponse(r: RewindRow, now = Date.now()): Promise<RewindResponse> {
  const sign = (f: { storageKey: string } | null | undefined) => (f ? signGet(f.storageKey) : Promise.resolve(null));
  const cover = r.photos.find((p) => p.kind === 'cover');
  const fav = r.photos.find((p) => p.kind === 'favorite');

  const [coverUrl, favUrl, videoUrl, captionsUrl, demoUrls] = await Promise.all([
    sign(cover?.file),
    sign(fav?.file),
    sign(r.videoFile),
    sign(r.captionsFile),
    Promise.all(r.demos.map((d) => signGet(d.file.storageKey))),
  ]);

  return {
    id: r.id,
    year: r.year,
    mediaExpiresAt: new Date(now + PLAYBACK_SECONDS * 1000).toISOString(),
    artist: { name: r.artist.name, hairstyle: r.artist.hairstyle as Hairstyle, skinTone: r.artist.skinTone as SkinTone },
    cover: { headline: r.openingHeadline, photoUrl: coverUrl },
    stats: {
      heroLabel: r.heroStatLabel,
      heroValue: r.heroStatValue,
      firstDay: day(r.firstDay),
      mood: r.mood,
      key: r.signatureKey,
      tempoStart: r.signatureTempoRangeStart,
      tempoEnd: r.signatureTempoRangeEnd,
      busiestMonth: r.busiestMonth,
      firstRecordTitle: r.firstRecordTitle,
      note: r.oneLinerAboutHours,
    },
    demos: r.demos.map((d, i) => ({ id: d.id, title: d.title, rank: d.rank, note: d.note, duration: d.duration, url: demoUrls[i] })),
    identity: {
      overall: r.overallRating,
      attributes: [r.attribute1Rating, r.attribute2Rating, r.attribute3Rating, r.attribute4Rating, r.attribute5Rating],
      build: r.playerBuild,
      position: r.playerPosition,
      height: r.height,
      signature: r.signatureSkillGift,
      sun: { sign: r.sunSign, description: r.sunSignDescription },
      moon: { sign: r.moonSign, description: r.moonSignDescription },
      rising: { sign: r.risingSign, description: r.risingSignDescription },
    },
    favorites: {
      lyric: r.favoriteLyric,
      creativeMoment: r.favoriteCreativeMoment,
      funnyMoment: r.funnyMoment,
      moment: fav ? { caption: fav.caption, photoUrl: favUrl } : null,
    },
    nextChapter: r.nextChapterCTA,
    video: videoUrl ? { url: videoUrl, captionsUrl } : null,
  };
}
