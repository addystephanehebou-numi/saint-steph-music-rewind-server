import Fastify, { type FastifyServerOptions } from 'fastify';
import { healthRoutes } from './routes/health.js';
import { publicRoutes } from './routes/public.js';
import { adminRoutes } from './routes/admin/index.js';

// Everything the server answers lives under /api. The frontend proxies /api/* here,
// so the browser sees one origin: no CORS, and the admin cookie stays same-site.
export function buildApp(opts: FastifyServerOptions = {}) {
  const app = Fastify({
    trustProxy: true,
    logger: {
      level: process.env.NODE_ENV === 'test' ? 'silent' : 'info',
      // Never log secrets, cookies or signed URLs.
      redact: ['req.headers.cookie', 'req.headers.authorization', 'res.headers["set-cookie"]'],
    },
    ...opts,
  });

  app.addHook('onSend', async (_req, reply) => {
    reply.header('Referrer-Policy', 'no-referrer');
    reply.header('X-Robots-Tag', 'noindex, nofollow');
    if (!reply.hasHeader('Cache-Control')) reply.header('Cache-Control', 'private, no-store');
  });

  app.register(healthRoutes, { prefix: '/api' });
  app.register(publicRoutes, { prefix: '/api' });
  app.register(adminRoutes, { prefix: '/api/admin' });

  app.setNotFoundHandler((_req, reply) => reply.code(404).send({ error: 'Not found' }));
  app.setErrorHandler<Error & { statusCode?: number }>((err, req, reply) => {
    const status = err.statusCode && err.statusCode < 500 ? err.statusCode : 500;
    if (status >= 500) req.log.error(err);
    reply.code(status).send({ error: status >= 500 ? 'Something went wrong' : err.message });
  });

  return app;
}
