import { PrismaNeon } from '@prisma/adapter-neon';
import { PrismaClient } from './generated/prisma/client.js';
import { env } from './env.js';

// One client per server process, connected through Neon's pooled URL.
let client: PrismaClient | undefined;

export function db(): PrismaClient {
  if (!client) {
    if (!env.DATABASE_URL) throw new Error('DATABASE_URL is not set');
    client = new PrismaClient({ adapter: new PrismaNeon({ connectionString: env.DATABASE_URL }) });
  }
  return client;
}

export async function closeDb() {
  await client?.$disconnect();
  client = undefined;
}
