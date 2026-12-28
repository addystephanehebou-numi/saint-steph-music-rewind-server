import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db.js';
import { CARDS, EVENT_TYPES } from '../lib/rewind.constants.js';
import { rewindInclude, toResponse } from '../lib/toResponse.js';
import { isAdmin } from './session.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const NOT_FOUND = { error: 'Not found' };

const EventBody = z.discriminatedUnion('type', [
  z.object({ type: z.literal('card_seen'), cardType: z.enum(CARDS), sessionId: z.uuid() }).strict(),
  z.object({ type: z.enum(EVENT_TYPES.filter((t) => t !== 'card_seen') as ['opened', 'finished']), sessionId: z.uuid() }).strict(),
]);

// The only public routes: read one Rewind, log one event. Nothing else.
export async function publicRoutes(app: FastifyInstance) {
  app.get<{ Params: { rewindId: string } }>('/rewinds/:rewindId', async (req, reply) => {
    const { rewindId } = req.params;
    if (!UUID.test(rewindId)) return reply.code(404).send(NOT_FOUND);
    const row = await db().rewind.findUnique({ where: { id: rewindId }, include: rewindInclude });
    if (!row) return reply.code(404).send(NOT_FOUND);
    reply.header('Cache-Control', 'private, no-store');
    return toResponse(row);
  });

  app.post<{ Params: { rewindId: string } }>('/rewinds/:rewindId/events', async (req, reply) => {
    const { rewindId } = req.params;
    if (!UUID.test(rewindId)) return reply.code(404).send(NOT_FOUND);
    const body = EventBody.safeParse(req.body);
    if (!body.success) return reply.code(400).send({ error: 'Bad event', field: body.error.issues[0]?.path.join('.') || null });
    const exists = await db().rewind.findUnique({ where: { id: rewindId }, select: { id: true } });
    if (!exists) return reply.code(404).send(NOT_FOUND);
    // Steph previewing a link doesn't count as the artist opening it.
    if (isAdmin(req)) return reply.code(204).send();
    const e = body.data;
    await db().event.create({
      data: { rewindId, type: e.type, sessionId: e.sessionId, cardType: e.type === 'card_seen' ? e.cardType : null },
    });
    return reply.code(204).send();
  });
}
