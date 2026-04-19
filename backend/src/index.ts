import 'dotenv/config';
import { initDb } from './db';
import { buildServer } from './server';
import { setupWebSocketRoute } from './api/routes/ws';
import { registerBoardRoutes } from './api/routes/board';
import { registerCardRoutes } from './api/routes/cards';
import { log } from './middleware/logger';

const PORT = parseInt(process.env.PORT ?? '3000', 10);
const DATABASE_PATH = process.env.DATABASE_PATH ?? './kanbuild.db';

async function main() {
  // Initialise database
  initDb(DATABASE_PATH);
  log('info', 'database', { message: `Database ready at ${DATABASE_PATH}` });

  // Build Fastify server
  const app = buildServer();

  // WebSocket at root level (frontend connects to /ws)
  await app.register(async (fastify) => {
    setupWebSocketRoute(fastify);
  });

  // REST API under /api/v1
  await app.register(async (fastify) => {
    registerBoardRoutes(fastify);
    registerCardRoutes(fastify);
  }, { prefix: '/api/v1' });

  // Reschedule any rate-limited jobs from previous run
  const { rescheduleRateLimitedJobs } = await import('./services/rate-limiter');
  await rescheduleRateLimitedJobs();

  // Start
  try {
    await app.listen({ port: PORT, host: '0.0.0.0' });
    log('info', 'server', { message: `Kanbuild daemon listening on port ${PORT}` });
  } catch (err) {
    log('error', 'server', { message: 'Failed to start server', error: String(err) });
    process.exit(1);
  }
}

main();
