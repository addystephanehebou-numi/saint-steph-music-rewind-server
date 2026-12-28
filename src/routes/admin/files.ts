import type { FastifyInstance } from 'fastify';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { db } from '../../db.js';
import { ALLOWED_UPLOADS, type UploadType, type UploadUrlResponse } from '../../lib/rewind.types.js';
import { signPut, storageKey } from '../../s3.js';

const MB = 1024 * 1024;
/** Image 2 MB, clip 2 MB, video 60 MB, captions 100 KB. */
const MAX_SIZE: Record<UploadType, number> = {
  'image/webp': 2 * MB, 'image/jpeg': 2 * MB, 'audio/mp4': 2 * MB, 'video/mp4': 60 * MB, 'text/vtt': 100 * 1024,
};
const LABEL: Record<UploadType, string> = {
  'image/webp': 'Images', 'image/jpeg': 'Images', 'audio/mp4': 'Clips', 'video/mp4': 'Videos', 'text/vtt': 'Captions',
};
/** What iPhones tend to hand you instead. */
const CONVERT: Record<string, string> = {
  'image/heic': 'Convert this to JPEG', 'image/heif': 'Convert this to JPEG', 'image/png': 'Convert this to JPEG or WebP',
  'video/quicktime': 'Convert this to MP4', 'audio/mpeg': 'Convert this to AAC (.m4a)', 'audio/x-m4a': 'Send it as audio/mp4 (.m4a)',
};

const Body = z.object({ name: z.string().trim().min(1).max(200), type: z.string(), size: z.number().int().positive() });

export async function fileRoutes(app: FastifyInstance) {
  // 1. Admin asks for a URL. 2. The browser PUTs the file straight to S3 with the same Content-Type.
  // 3. Only after that succeeds does admin save the fileId on the Rewind. File bytes never pass through here.
  app.post('/files/upload-url', async (req, reply) => {
    const body = Body.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'Bad file details', field: body.error.issues[0]?.path.join('.') });
    const { name, type, size } = body.data;
    if (!(type in ALLOWED_UPLOADS)) {
      return reply.code(400).send({ error: CONVERT[type] ?? 'That file type isn’t allowed', field: 'type' });
    }
    const t = type as UploadType;
    if (size > MAX_SIZE[t]) {
      const limit = MAX_SIZE[t] >= MB ? `${MAX_SIZE[t] / MB} MB` : `${MAX_SIZE[t] / 1024} KB`;
      return reply.code(400).send({ error: `${LABEL[t]} can be up to ${limit}`, field: 'size' });
    }
    const id = randomUUID();
    const key = storageKey(id, ALLOWED_UPLOADS[t]); // never the uploaded file's own name
    await db().file.create({ data: { id, name, storageKey: key, type: t, size } });
    const res: UploadUrlResponse = { fileId: id, uploadUrl: await signPut(key, t, size) };
    return reply.code(201).send(res);
  });
}
