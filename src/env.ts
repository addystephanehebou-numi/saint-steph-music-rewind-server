import { z } from 'zod';

// Read once at startup. Secrets come from .env.local locally and from the host's settings in production.
const Env = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  /** The frontend's origin. Mutations must come from here, and artist links are built on it. */
  SITE_URL: z.url().default('http://localhost:3000'),
  DATABASE_URL: z.string().optional(),
  DIRECT_URL: z.string().optional(),
  // Not AWS_*: Vercel reserves those names for its own AWS setup.
  S3_REGION: z.string().optional(),
  S3_ACCESS_KEY_ID: z.string().optional(),
  S3_SECRET_ACCESS_KEY: z.string().optional(),
  S3_BUCKET: z.string().optional(),
  ADMIN_PASSWORD_HASH: z.string().optional(),
  SESSION_SECRET: z.string().optional(),
});

// Empty strings in .env files mean "not set".
const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== ''));
export const env = Env.parse(raw);
export type AppEnv = typeof env;
