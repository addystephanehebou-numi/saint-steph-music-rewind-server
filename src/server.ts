// Vercel only accepts an entrypoint that imports fastify itself, so keep this import here.
import type { FastifyInstance } from 'fastify';
import { env } from './env.js';
import { buildApp } from './build-app.js';

const app: FastifyInstance = buildApp();

// Don't await this: Vercel holds back 'listening' until this file has finished loading, so awaiting it hangs every request.
app.listen({ port: env.PORT, host: '0.0.0.0' }).catch((err) => {
  app.log.error(err);
  process.exit(1);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => void app.close().then(() => process.exit(0)));
}
