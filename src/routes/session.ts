import { createHmac, scrypt, timingSafeEqual } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { env } from '../env.js';

// The admin session: one signed, HttpOnly cookie. No session table: the cookie carries its own expiry, signed with SESSION_SECRET.
export const COOKIE = 'rw_admin';
export const SESSION_DAYS = 7;

function mac(value: string) {
  if (!env.SESSION_SECRET) throw new Error('SESSION_SECRET is not set');
  return createHmac('sha256', env.SESSION_SECRET).update(value).digest('base64url');
}

function readCookie(req: FastifyRequest, name: string) {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

export function isAdmin(req: FastifyRequest): boolean {
  if (!env.SESSION_SECRET) return false;
  const raw = readCookie(req, COOKIE);
  if (!raw) return false;
  const [exp, sig] = raw.split('.');
  if (!exp || !sig || !/^\d+$/.test(exp) || Number(exp) < Date.now()) return false;
  const want = Buffer.from(mac(`admin.${exp}`)), got = Buffer.from(sig);
  return want.length === got.length && timingSafeEqual(want, got);
}

const secure = () => env.NODE_ENV === 'production' || env.SITE_URL.startsWith('https:');

export function setSession(reply: FastifyReply) {
  const exp = Date.now() + SESSION_DAYS * 864e5;
  const value = `${exp}.${mac(`admin.${exp}`)}`;
  reply.header('Set-Cookie', `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}${secure() ? '; Secure' : ''}`);
}

export function clearSession(reply: FastifyReply) {
  reply.header('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0${secure() ? '; Secure' : ''}`);
}

/** ADMIN_PASSWORD_HASH is "<salt hex>:<key hex>", made by scripts/set-admin-password.mjs (scrypt, 64-byte key). */
export async function checkPassword(password: string): Promise<boolean> {
  const stored = env.ADMIN_PASSWORD_HASH;
  if (!stored || !stored.includes(':')) return false;
  const [saltHex, keyHex] = stored.split(':');
  const want = Buffer.from(keyHex, 'hex');
  const got = await new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize('NFKC'), Buffer.from(saltHex, 'hex'), want.length, (err, key) => (err ? reject(err) : resolve(key))),
  );
  return want.length === got.length && timingSafeEqual(want, got);
}
