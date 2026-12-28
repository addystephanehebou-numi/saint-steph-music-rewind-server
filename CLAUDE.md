# Saint Steph Rewind 2026: API server

The backend for Rewind. The full spec, design and build plan live in the frontend repo next to this one: `../saint-steph-music-rewind-client-web/CLAUDE.md` and its `docs/`. Read those first. `docs/2-backend.md` is the source of truth for routes, data and security.

- Fastify 5, TypeScript strict, ESM, run with `tsx`. All routes under `/api`.
- The frontend proxies `/api/*` here, so requests arrive from the frontend's origin (`SITE_URL`). Mutations check `Origin` against it.
- `src/lib/rewind.types.ts` and `rewind.constants.ts` must stay identical to the frontend's copies (`npm test` checks).
- Prisma 7 only: pin `prisma`, `@prisma/client`, `@prisma/adapter-neon` to the same 7.x.
- Secrets live in `.env.local` (never commit, never log). Ask before adding dependencies, changing the schema or `RewindResponse`, or deploying.
