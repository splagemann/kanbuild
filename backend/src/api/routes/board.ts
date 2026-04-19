import { FastifyInstance } from 'fastify';
import { getBoard } from '../../services/board.service';

export function registerBoardRoutes(app: FastifyInstance): void {
  app.get('/board', async (_req, reply) => {
    const board = getBoard();
    reply.send({ columns: board });
  });
}
