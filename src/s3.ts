import { DeleteObjectsCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from './env.js';

/** Playback links last 12 hours; the response says when, in mediaExpiresAt. */
export const PLAYBACK_SECONDS = 12 * 60 * 60;
/** Upload links last 10 minutes. */
export const UPLOAD_SECONDS = 10 * 60;

let client: S3Client | undefined;
function s3() {
  if (!client) {
    if (!env.S3_REGION || !env.S3_BUCKET || !env.S3_ACCESS_KEY_ID || !env.S3_SECRET_ACCESS_KEY) throw new Error('S3 is not configured');
    // Newer SDKs add a checksum to signed uploads, which browsers can't send. Only add it when S3 requires one.
    // Credentials are passed explicitly so the host's own AWS environment is never picked up by mistake.
    client = new S3Client({
      region: env.S3_REGION,
      credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
  }
  return client;
}

export const storageKey = (fileId: string, ext: string, year = 2026) => `rewinds/${year}/${fileId}.${ext}`;

export function signGet(key: string, seconds = PLAYBACK_SECONDS) {
  return getSignedUrl(s3(), new GetObjectCommand({ Bucket: env.S3_BUCKET, Key: key }), { expiresIn: seconds });
}

/** The browser must send exactly this Content-Type, or S3 refuses the upload. */
export function signPut(key: string, contentType: string, size: number) {
  return getSignedUrl(
    s3(),
    new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, ContentType: contentType, ContentLength: size }),
    { expiresIn: UPLOAD_SECONDS, signableHeaders: new Set(['content-type']) },
  );
}

export async function putObject(key: string, body: Uint8Array, contentType: string) {
  await s3().send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: key, Body: body, ContentType: contentType }));
}

export async function deleteObjects(keys: string[]) {
  if (!keys.length) return;
  await s3().send(new DeleteObjectsCommand({ Bucket: env.S3_BUCKET, Delete: { Objects: keys.map((Key) => ({ Key })) } }));
}
