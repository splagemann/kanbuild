import { FastifyInstance } from 'fastify';
import { registerClient, sendToClient } from '../websocket';
import { getBoard } from '../../services/board.service';

export function setupWebSocketRoute(app: FastifyInstance): void {
  app.get('/ws', { websocket: true }, (socket) => {
    registerClient(socket);

    // Send full board snapshot to newly connected client
    const snapshot = getBoard();
    sendToClient(socket, 'board:snapshot', { columns: snapshot });

    socket.on('message', (raw: Buffer | string) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'client:ping') {
          sendToClient(socket, 'server:pong', {});
        }
      } catch {
        // Ignore malformed messages
      }
    });
  });
}
