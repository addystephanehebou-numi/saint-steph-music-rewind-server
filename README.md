# saint-steph-music-rewind-server

The backend for Saint Steph Rewind 2026: a Fastify API (TypeScript) that owns the database (Neon + Prisma 7), S3 signing, the admin session and every secret. The frontend (`saint-steph-music-rewind-client-web`) forwards `/api/*` here.

## Run it
```
npm install
npm run dev          # http://localhost:4000/api/health
npm test             # includes a check that the shared contract matches the frontend copy
npm run typecheck
npm run set-admin-password   # run in your own terminal; writes only the hash to .env.local
npm run db:migrate:dev       # apply schema changes locally (uses DIRECT_URL)
npm run db:migrate           # apply committed migrations (production)
npm run db:seed              # one sample artist with real files in S3; prints the link
```
`npm install` also runs `prisma generate` (the client goes to `src/generated`, which isn't committed).

## Env
Copy `.env.example` to `.env.local` and fill it in. Never commit it. `SITE_URL` is the frontend's origin.

## Layout
| Path | What |
| --- | --- |
| `src/build-app.ts` | Builds the Fastify app. All routes under `/api` |
| `src/server.ts` | Starts it. This is also the file Vercel finds and runs |
| `src/routes/` | One file per route group |
| `src/lib/rewind.*.ts` | The contract shared with the frontend. Keep both copies identical |
| `src/db.ts`, `src/s3.ts` | One Prisma client (Neon adapter, pooled URL); S3 signing |
| `src/lib/toResponse.ts` | Database row → `RewindResponse`, field by field, so nothing private leaks |
| `prisma/` | Schema, migrations (the first one includes `checks.sql`) and the seed |
| `prisma.config.ts` | Prisma 7 config: migrations use `DIRECT_URL` |
| `config/` | S3 bucket CORS and IAM policy |

## Deploy (Vercel)

One Vercel project for this folder; Vercel finds `src/server.ts` and runs it as a single function. `vercel.json` pins it to `pdx1` (Portland), next to the Neon database in us-west-2.

1. Set these in the project's Environment Variables (Production): `DATABASE_URL`, `DIRECT_URL`, `S3_REGION`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET`, `ADMIN_PASSWORD_HASH`, `SESSION_SECRET`, and `SITE_URL` = the public site, e.g. `https://rewind.saintstephmusic.com`. The S3 names deliberately aren't `AWS_*`: Vercel reserves those.
2. `npm install` runs `prisma generate` (postinstall). Run `npm run db:migrate` from your machine before a deploy that adds a migration.
3. Add the public site's origin to the bucket's CORS `AllowedOrigins`, next to `http://localhost:3000`, or admin uploads will fail in the browser.
4. Point the frontend's `API_ORIGIN` at this project's URL.
