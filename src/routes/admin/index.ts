import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { env } from '../../env.js';
import { checkPassword, clearSession, isAdmin, setSession } from '../session.js';
import { fileRoutes } from './files.js';
import { rewindRoutes } from './rewinds.js';

/** Wrong passwords per address. In memory: enough for one admin, and it resets with the process. */
const failures = new Map<string, { n: number; since: number }>();
const WINDOW_MS = 15 * 60_000;
const LOCK_AFTER = 10;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// Every route here except login needs the admin session. Changes must also come from the frontend's own origin.
export async function adminRoutes(app: FastifyInstance) {
  app.addHook('onRequest', async (req, reply) => {
    const isLogin = req.routeOptions.url === '/api/admin/login';
    if (!isLogin && !isAdmin(req)) return reply.code(401).send({ error: 'Sign in first' });
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      const origin = req.headers.origin;
      if (origin !== new URL(env.SITE_URL).origin) return reply.code(403).send({ error: 'Wrong origin' });
    }
  });

  app.post('/login', async (req, reply) => {
    const body = z.object({ password: z.string().min(1).max(200) }).safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'Enter the password', field: 'password' });
    const ip = req.ip, now = Date.now();
    const f = failures.get(ip);
    if (f && now - f.since > WINDOW_MS) failures.delete(ip);
    const tries = failures.get(ip)?.n ?? 0;
    if (tries >= LOCK_AFTER) return reply.code(429).send({ error: 'Too many tries. Wait 15 minutes.' });
    if (await checkPassword(body.data.password)) {
      failures.delete(ip);
      setSession(reply);
      return reply.code(204).send();
    }
    failures.set(ip, { n: tries + 1, since: f?.since ?? now });
    await sleep(Math.min(250 * 2 ** tries, 4000)); // each wrong try waits longer
    return reply.code(401).send({ error: 'Wrong password' });
  });

  app.post('/logout', async (_req, reply) => {
    clearSession(reply);
    return reply.code(204).send();
  });

  app.get('/session', async () => ({ ok: true }));

  await app.register(fileRoutes);
  await app.register(rewindRoutes);
}
