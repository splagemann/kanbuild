import { FastifyInstance } from 'fastify';
import {
  createNewCard,
  editCard,
  removeCard,
  moveCard,
  getCardJobs,
} from '../../services/board.service';
import { broadcast } from '../websocket';
import { findCardById } from '../../models/card';
import { enqueueAgentJobForCard } from '../../services/job-queue';
import { findColumnById } from '../../models/column';

export function registerCardRoutes(app: FastifyInstance): void {
  // POST /cards — create a new card
  app.post<{ Body: { title: string; description?: string } }>('/cards', async (req, reply) => {
    const { title, description } = req.body ?? {};
    if (!title || typeof title !== 'string' || title.trim().length === 0) {
      return reply
        .status(400)
        .send({ error: 'title is required and must be between 1 and 280 characters' });
    }
    if (title.trim().length > 280) {
      return reply
        .status(400)
        .send({ error: 'title is required and must be between 1 and 280 characters' });
    }
    const card = createNewCard({ title: title.trim(), description });
    broadcast('board:card_created', { card });
    reply.status(201).send(card);
  });

  // PATCH /cards/:id — update title/description
  app.patch<{ Params: { id: string }; Body: { title?: string; description?: string } }>(
    '/cards/:id',
    async (req, reply) => {
      const { id } = req.params;
      const { title, description } = req.body ?? {};

      if (title !== undefined) {
        if (typeof title !== 'string' || title.trim().length === 0 || title.trim().length > 280) {
          return reply
            .status(400)
            .send({ error: 'title must be between 1 and 280 characters' });
        }
      }

      const card = editCard(id, { title: title?.trim(), description });
      if (!card) return reply.status(404).send({ error: 'Card not found' });

      broadcast('board:card_updated', { card });
      reply.send(card);
    },
  );

  // DELETE /cards/:id
  app.delete<{ Params: { id: string } }>('/cards/:id', async (req, reply) => {
    const { id } = req.params;
    const deleted = removeCard(id);
    if (!deleted) return reply.status(404).send({ error: 'Card not found' });

    broadcast('board:card_deleted', { card_id: id });
    reply.status(204).send();
  });

  // POST /cards/:id/move
  app.post<{
    Params: { id: string };
    Body: { column_id: string; position?: number };
  }>('/cards/:id/move', async (req, reply) => {
    const { id } = req.params;
    const { column_id, position = 0 } = req.body ?? {};

    if (!column_id) {
      return reply.status(400).send({ error: 'column_id is required' });
    }

    const result = moveCard(id, column_id, position);

    if (!result.success) {
      if (result.code === 'NOT_FOUND' || result.code === 'INVALID_COLUMN') {
        return reply.status(404).send({ error: result.message });
      }
      if (result.code === 'WIP_LIMIT') {
        return reply.status(409).send({
          error: 'WIP limit reached',
          message: result.message,
          column_id,
          wip_limit: result.wip_limit,
          current_count: result.current_count,
        });
      }
    }

    if (!result.success) return reply.status(500).send({ error: 'Move failed' });

    const { card } = result;
    broadcast('board:card_moved', {
      card_id: id,
      from_column: findCardById(id)?.column_id,
      to_column: column_id,
      position,
    });
    broadcast('board:card_updated', { card });

    // Trigger agent job if moving to an active column
    const targetColumn = findColumnById(column_id);
    if (targetColumn?.agent_stage) {
      await enqueueAgentJobForCard(card, targetColumn.agent_stage as 'plan' | 'execute' | 'deploy');
    }

    reply.send(card);
  });

  // GET /cards/:id/jobs
  app.get<{ Params: { id: string } }>('/cards/:id/jobs', async (req, reply) => {
    const { id } = req.params;
    if (!findCardById(id)) return reply.status(404).send({ error: 'Card not found' });
    const jobs = getCardJobs(id);
    reply.send({ jobs });
  });
}
