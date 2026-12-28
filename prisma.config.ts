import { existsSync } from 'node:fs';
import { defineConfig, env } from 'prisma/config';

// The CLI doesn't read .env files by itself. Locally they're in .env.local; on the host they're real env vars.
if (existsSync('.env.local')) process.loadEnvFile('.env.local');

// Migrations go over the direct (unpooled) connection. The app itself uses DATABASE_URL through the Neon adapter.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations', seed: "tsx --env-file-if-exists=.env.local prisma/seed.ts" },
  datasource: { url: env('DIRECT_URL') },
});
