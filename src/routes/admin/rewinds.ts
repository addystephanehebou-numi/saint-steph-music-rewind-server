import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../../db.js';
import { env } from '../../env.js';
import { CARDS, HAIRSTYLES, LIMITS, POSITIONS, SKIN_TONES, ZODIAC_SIGNS } from '../../lib/rewind.constants.js';
import type { UploadType } from '../../lib/rewind.types.js';
import {
  ADMIN_LIMITS as L, GENDERS, ROLES,
  type AdminFile, type AdminListItem, type AdminRewind, type AdminRewindInput,
} from '../../lib/admin.types.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { deleteObjects, signGet } from '../../s3.js';

// ---------- Validation: every body through Zod, with LIMITS from the shared constants ----------
const text = (max: number) => z.string().trim().max(max, `Up to ${max} characters`);
const optText = (max: number) => text(max).transform((s) => s || null).nullable();
const id = z.uuid();
const score = (min: number) => z.number().int().min(min, `At least ${min}`).max(LIMITS.ratingMax, `At most ${LIMITS.ratingMax}`);
const sign = z.object({ sign: z.enum(ZODIAC_SIGNS), description: text(L.signDescription).min(1, 'Required') });

const Artist = z.object({
  name: text(L.name).min(1, 'Required'),
  gender: z.enum(GENDERS), role: z.enum(ROLES),
  hairstyle: z.enum(Object.keys(HAIRSTYLES) as [string, ...string[]]),
  skinTone: z.enum(Object.keys(SKIN_TONES) as [string, ...string[]]),
});
const Stats = z.object({
  heroLabel: optText(L.heroLabel), heroValue: optText(L.heroValue),
  firstDay: z.iso.date('Use YYYY-MM-DD').nullable(),
  mood: optText(L.shortText), key: optText(L.shortText),
  tempoStart: z.number().int().min(30).max(250).nullable(), tempoEnd: z.number().int().min(30).max(250).nullable(),
  busiestMonth: optText(L.shortText), firstRecordTitle: optText(L.shortText), note: optText(L.statsNote),
});
const Identity = z.object({
  overall: score(LIMITS.overallMin),
  attributes: z.tuple([score(LIMITS.attributeMin), score(LIMITS.attributeMin), score(LIMITS.attributeMin), score(LIMITS.attributeMin), score(LIMITS.attributeMin)]),
  build: text(L.build).min(1, 'Required'), position: z.enum(POSITIONS),
  height: text(L.height).min(1, 'Required'), signature: text(L.signature).min(1, 'Required'),
  sun: sign, moon: sign, rising: sign,
});
const Favorites = z.object({
  lyric: optText(LIMITS.favoriteLyric), creativeMoment: optText(LIMITS.favoriteCreativeMoment),
  funnyMoment: optText(LIMITS.funnyMoment), momentCaption: optText(LIMITS.photoCaption), momentFileId: id.nullable(),
});
const Demo = z.object({
  fileId: id, title: text(L.demoTitle).min(1, 'Required'), rank: z.number().int().min(1).max(LIMITS.demosMax),
  note: optText(L.demoNote), duration: z.number().int().min(1).max(LIMITS.clipSecondsMax, `Clips are up to ${LIMITS.clipSecondsMax} seconds`),
});
const Demos = z.array(Demo).max(LIMITS.demosMax, `Up to ${LIMITS.demosMax} demos`).superRefine((ds, ctx) => {
  const ranks = ds.map((d) => d.rank).sort((a, b) => a - b);
  if (ranks.some((r, i) => r !== i + 1)) ctx.addIssue({ code: 'custom', message: 'Ranks must run 1, 2, 3… with no gaps' });
  if (new Set(ds.map((d) => d.fileId)).size !== ds.length) ctx.addIssue({ code: 'custom', message: 'Each demo needs its own clip' });
});

const Input = z.object({
  artist: Artist, headline: text(L.headline).min(1, 'Required'), coverFileId: id.nullable(),
  stats: Stats, identity: Identity, favorites: Favorites,
  nextChapter: text(LIMITS.nextChapterCTA), videoFileId: id.nullable(), captionsFileId: id.nullable(), demos: Demos,
}).strict();
const Patch = z.object({
  artist: Artist.partial(), headline: Input.shape.headline, coverFileId: Input.shape.coverFileId,
  stats: Stats.partial(), identity: Identity.partial(), favorites: Favorites.partial(),
  nextChapter: Input.shape.nextChapter, videoFileId: Input.shape.videoFileId, captionsFileId: Input.shape.captionsFileId, demos: Demos,
}).partial().strict();

function bad(issues: z.core.$ZodIssue[]) {
  const i = issues[0];
  return { error: i?.message ?? 'Check the form', field: i?.path.join('.') || null };
}

const include = {
  artist: true, demos: { include: { file: true }, orderBy: { rank: 'asc' } }, photos: { include: { file: true } },
  videoFile: true, captionsFile: true,
} as const satisfies Prisma.RewindInclude;
type Row = Prisma.RewindGetPayload<{ include: typeof include }>;

const link = (rewindId: string) => `${env.SITE_URL.replace(/\/$/, '')}/${rewindId}`;

/** Which file types each slot takes. A file is checked before it's attached. */
const SLOT_TYPES = { cover: ['image/webp', 'image/jpeg'], moment: ['image/webp', 'image/jpeg'], video: ['video/mp4'], captions: ['text/vtt'], demo: ['audio/mp4'] } as const;
type Slot = keyof typeof SLOT_TYPES;

async function checkFiles(tx: Prisma.TransactionClient, wanted: { slot: Slot; id: string; field: string }[]) {
  if (!wanted.length) return null;
  const files = await tx.file.findMany({ where: { id: { in: wanted.map((w) => w.id) } } });
  for (const w of wanted) {
    const f = files.find((x) => x.id === w.id);
    if (!f) return { error: 'That upload wasn’t found. Upload it again.', field: w.field };
    if (!(SLOT_TYPES[w.slot] as readonly string[]).includes(f.type)) return { error: 'Wrong kind of file for this spot', field: w.field };
  }
  return null;
}

// ---------- Ready rule and list ----------
function missingOf(r: Row): string[] {
  const m: string[] = [];
  if (!r.openingHeadline) m.push('headline');
  if (!r.demos.length) m.push('demos');
  if (!r.nextChapterCTA) m.push('2027 line');
  if (!r.videoFileId) m.push('video');
  else if (!r.captionsFileId) m.push('captions');
  const fav = r.photos.find((p) => p.kind === 'favorite');
  if (!r.favoriteLyric && !r.favoriteCreativeMoment && !r.funnyMoment && !fav) m.push('a favorite');
  if (!(r.heroStatLabel && r.heroStatValue) && !r.firstDay) m.push('hero stat or first day');
  return m;
}

async function toAdmin(r: Row): Promise<AdminRewind> {
  const cover = r.photos.find((p) => p.kind === 'cover'), fav = r.photos.find((p) => p.kind === 'favorite');
  const all = [cover?.file, fav?.file, r.videoFile, r.captionsFile, ...r.demos.map((d) => d.file)].filter((f) => f != null);
  const files: Record<string, AdminFile> = {};
  await Promise.all(all.map(async (f) => {
    files[f.id] = { id: f.id, name: f.name, type: f.type as UploadType, size: f.size, url: await signGet(f.storageKey, 3600) };
  }));
  return {
    id: r.id, link: link(r.id), files,
    artist: { name: r.artist.name, gender: r.artist.gender, role: r.artist.role, hairstyle: r.artist.hairstyle as never, skinTone: r.artist.skinTone as never },
    headline: r.openingHeadline, coverFileId: cover?.fileId ?? null,
    stats: {
      heroLabel: r.heroStatLabel, heroValue: r.heroStatValue, firstDay: r.firstDay ? r.firstDay.toISOString().slice(0, 10) : null,
      mood: r.mood, key: r.signatureKey, tempoStart: r.signatureTempoRangeStart, tempoEnd: r.signatureTempoRangeEnd,
      busiestMonth: r.busiestMonth, firstRecordTitle: r.firstRecordTitle, note: r.oneLinerAboutHours,
    },
    identity: {
      overall: r.overallRating, attributes: [r.attribute1Rating, r.attribute2Rating, r.attribute3Rating, r.attribute4Rating, r.attribute5Rating],
      build: r.playerBuild, position: r.playerPosition, height: r.height, signature: r.signatureSkillGift,
      sun: { sign: r.sunSign, description: r.sunSignDescription }, moon: { sign: r.moonSign, description: r.moonSignDescription },
      rising: { sign: r.risingSign, description: r.risingSignDescription },
    },
    favorites: { lyric: r.favoriteLyric, creativeMoment: r.favoriteCreativeMoment, funnyMoment: r.funnyMoment, momentCaption: fav?.caption ?? null, momentFileId: fav?.fileId ?? null },
    nextChapter: r.nextChapterCTA, videoFileId: r.videoFileId, captionsFileId: r.captionsFileId,
    demos: r.demos.map((d) => ({ fileId: d.fileId, title: d.title, rank: d.rank, note: d.note, duration: d.duration })),
  };
}

// ---------- Writing ----------
type Sections = z.infer<typeof Patch>;

/** Scalar columns from whatever sections were sent. */
function columns(p: Sections): Prisma.RewindUncheckedUpdateInput {
  const c: Prisma.RewindUncheckedUpdateInput = {};
  if (p.headline !== undefined) c.openingHeadline = p.headline;
  if (p.nextChapter !== undefined) c.nextChapterCTA = p.nextChapter;
  if (p.videoFileId !== undefined) c.videoFileId = p.videoFileId;
  if (p.captionsFileId !== undefined) c.captionsFileId = p.captionsFileId;
  const s = p.stats;
  if (s) {
    if (s.heroLabel !== undefined) c.heroStatLabel = s.heroLabel;
    if (s.heroValue !== undefined) c.heroStatValue = s.heroValue;
    if (s.firstDay !== undefined) c.firstDay = s.firstDay ? new Date(`${s.firstDay}T00:00:00Z`) : null;
    if (s.mood !== undefined) c.mood = s.mood;
    if (s.key !== undefined) c.signatureKey = s.key;
    if (s.tempoStart !== undefined) c.signatureTempoRangeStart = s.tempoStart;
    if (s.tempoEnd !== undefined) c.signatureTempoRangeEnd = s.tempoEnd;
    if (s.busiestMonth !== undefined) c.busiestMonth = s.busiestMonth;
    if (s.firstRecordTitle !== undefined) c.firstRecordTitle = s.firstRecordTitle;
    if (s.note !== undefined) c.oneLinerAboutHours = s.note;
  }
  const i = p.identity;
  if (i) {
    if (i.overall !== undefined) c.overallRating = i.overall;
    if (i.attributes) [c.attribute1Rating, c.attribute2Rating, c.attribute3Rating, c.attribute4Rating, c.attribute5Rating] = i.attributes;
    if (i.build !== undefined) c.playerBuild = i.build;
    if (i.position !== undefined) c.playerPosition = i.position;
    if (i.height !== undefined) c.height = i.height;
    if (i.signature !== undefined) c.signatureSkillGift = i.signature;
    if (i.sun) { c.sunSign = i.sun.sign; c.sunSignDescription = i.sun.description; }
    if (i.moon) { c.moonSign = i.moon.sign; c.moonSignDescription = i.moon.description; }
    if (i.rising) { c.risingSign = i.rising.sign; c.risingSignDescription = i.rising.description; }
  }
  const f = p.favorites;
  if (f) {
    if (f.lyric !== undefined) c.favoriteLyric = f.lyric;
    if (f.creativeMoment !== undefined) c.favoriteCreativeMoment = f.creativeMoment;
    if (f.funnyMoment !== undefined) c.funnyMoment = f.funnyMoment;
  }
  return c;
}

function filesIn(p: Sections) {
  const w: { slot: Slot; id: string; field: string }[] = [];
  if (p.coverFileId) w.push({ slot: 'cover', id: p.coverFileId, field: 'coverFileId' });
  if (p.favorites?.momentFileId) w.push({ slot: 'moment', id: p.favorites.momentFileId, field: 'favorites.momentFileId' });
  if (p.videoFileId) w.push({ slot: 'video', id: p.videoFileId, field: 'videoFileId' });
  if (p.captionsFileId) w.push({ slot: 'captions', id: p.captionsFileId, field: 'captionsFileId' });
  p.demos?.forEach((d, i) => w.push({ slot: 'demo', id: d.fileId, field: `demos.${i}.fileId` }));
  return w;
}

/** Photos, demos: each sent list or slot replaces what was there. */
async function writeChildren(tx: Prisma.TransactionClient, rewindId: string, p: Sections) {
  if (p.coverFileId !== undefined) {
    await tx.photo.deleteMany({ where: { rewindId, kind: 'cover' } });
    if (p.coverFileId) await tx.photo.create({ data: { rewindId, kind: 'cover', fileId: p.coverFileId } });
  }
  const f = p.favorites;
  if (f && (f.momentCaption !== undefined || f.momentFileId !== undefined)) {
    const old = await tx.photo.findUnique({ where: { rewindId_kind: { rewindId, kind: 'favorite' } } });
    const caption = f.momentCaption !== undefined ? f.momentCaption : old?.caption ?? null;
    const fileId = f.momentFileId !== undefined ? f.momentFileId : old?.fileId ?? null;
    await tx.photo.deleteMany({ where: { rewindId, kind: 'favorite' } });
    if (caption || fileId) await tx.photo.create({ data: { rewindId, kind: 'favorite', caption, fileId } });
  }
  if (p.demos) {
    await tx.songDemo.deleteMany({ where: { rewindId } });
    if (p.demos.length) await tx.songDemo.createMany({ data: p.demos.map((d) => ({ ...d, rewindId })) });
  }
}

/** Files no longer attached to anything (replaced or removed): delete the rows and the S3 objects. */
async function sweep(fileIds: string[]) {
  if (!fileIds.length) return;
  const loose = await db().file.findMany({
    where: { id: { in: fileIds }, videoFor: null, captionsFor: null, demo: null, photo: null },
    select: { id: true, storageKey: true },
  });
  if (!loose.length) return;
  await db().file.deleteMany({ where: { id: { in: loose.map((f) => f.id) } } });
  await deleteObjects(loose.map((f) => f.storageKey)).catch(() => {}); // a leftover object is harmless; the row is gone
}

const fileIdsOf = (r: Row) =>
  [r.videoFileId, r.captionsFileId, ...r.photos.map((p) => p.fileId), ...r.demos.map((d) => d.fileId)].filter((x): x is string => !!x);

// ---------- Routes ----------
export async function rewindRoutes(app: FastifyInstance) {
  app.get('/rewinds', async () => {
    const rows = await db().rewind.findMany({ include: { ...include, events: { select: { type: true, cardType: true } } }, orderBy: { createdAt: 'asc' } });
    return rows.map((r): AdminListItem => {
      const seen = r.events.filter((e) => e.type === 'card_seen').map((e) => CARDS.indexOf(e.cardType!));
      return {
        id: r.id, name: r.artist.name, link: link(r.id), missing: missingOf(r),
        opened: r.events.filter((e) => e.type === 'opened').length,
        furthestCard: seen.length ? CARDS[Math.max(...seen)] : null,
        finished: r.events.some((e) => e.type === 'finished'),
        updatedAt: r.updatedAt.toISOString(),
      };
    });
  });

  app.post('/rewinds', async (req, reply) => {
    const body = Input.safeParse(req.body);
    if (!body.success) return reply.code(400).send(bad(body.error.issues));
    const p = body.data;
    const result = await db().$transaction(async (tx) => {
      const problem = await checkFiles(tx, filesIn(p));
      if (problem) return { problem };
      const artist = await tx.artist.create({ data: p.artist });
      const created = await tx.rewind.create({
        data: { ...(columns(p) as Prisma.RewindUncheckedCreateInput), artistId: artist.id },
      });
      await writeChildren(tx, created.id, p);
      return { id: created.id };
    });
    if ('problem' in result) return reply.code(400).send(result.problem);
    const row = await db().rewind.findUniqueOrThrow({ where: { id: result.id }, include });
    return reply.code(201).send(await toAdmin(row));
  });

  app.get<{ Params: { rewindId: string } }>('/rewinds/:rewindId', async (req, reply) => {
    if (!id.safeParse(req.params.rewindId).success) return reply.code(404).send({ error: 'Not found' });
    const row = await db().rewind.findUnique({ where: { id: req.params.rewindId }, include });
    if (!row) return reply.code(404).send({ error: 'Not found' });
    return toAdmin(row);
  });

  app.patch<{ Params: { rewindId: string } }>('/rewinds/:rewindId', async (req, reply) => {
    if (!id.safeParse(req.params.rewindId).success) return reply.code(404).send({ error: 'Not found' });
    const body = Patch.safeParse(req.body);
    if (!body.success) return reply.code(400).send(bad(body.error.issues));
    const p = body.data, rewindId = req.params.rewindId;
    const before = await db().rewind.findUnique({ where: { id: rewindId }, include });
    if (!before) return reply.code(404).send({ error: 'Not found' });
    const result = await db().$transaction(async (tx) => {
      const problem = await checkFiles(tx, filesIn(p));
      if (problem) return { problem };
      if (p.artist && Object.keys(p.artist).length) await tx.artist.update({ where: { id: before.artistId }, data: p.artist });
      await writeChildren(tx, rewindId, p);
      await tx.rewind.update({ where: { id: rewindId }, data: { ...columns(p), updatedAt: new Date() } });
      return { ok: true };
    });
    if ('problem' in result) return reply.code(400).send(result.problem);
    await sweep(fileIdsOf(before));
    const row = await db().rewind.findUniqueOrThrow({ where: { id: rewindId }, include });
    return toAdmin(row);
  });

  app.delete<{ Params: { rewindId: string } }>('/rewinds/:rewindId', async (req, reply) => {
    if (!id.safeParse(req.params.rewindId).success) return reply.code(404).send({ error: 'Not found' });
    const row = await db().rewind.findUnique({ where: { id: req.params.rewindId }, include });
    if (!row) return reply.code(404).send({ error: 'Not found' });
    const fileIds = fileIdsOf(row);
    await db().$transaction(async (tx) => {
      await tx.rewind.delete({ where: { id: row.id } }); // demos, photos and events go with it
      const others = await tx.rewind.count({ where: { artistId: row.artistId } });
      if (!others) await tx.artist.delete({ where: { id: row.artistId } });
    });
    await sweep(fileIds);
    return reply.code(204).send();
  });
}
