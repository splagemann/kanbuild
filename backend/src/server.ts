import Fastify from 'fastify';
import fastifyWebsocket from '@fastify/websocket';
import fastifyStatic from '@fastify/static';
import { join } from 'path';
import { existsSync, readFileSync } from 'fs';

export function buildServer() {
  const app = Fastify({ logger: true });

  // WebSocket support
  app.register(fastifyWebsocket);

  // Serve built frontend (production) + SPA fallback
  const distPath = join(__dirname, '../../frontend/dist');
  if (existsSync(distPath)) {
    app.register(fastifyStatic, {
      root: distPath,
      prefix: '/',
      // Don't send 404 for missing files — SPA fallback handles it
      wildcard: false,
    });

    // SPA fallback: serve index.html for any non-API, non-asset GET request
    app.setNotFoundHandler((request, reply) => {
      if (
        request.method === 'GET' &&
        !request.url.startsWith('/api/') &&
        !request.url.startsWith('/ws')
      ) {
        const indexPath = join(distPath, 'index.html');
        if (existsSync(indexPath)) {
          reply.type('text/html').send(readFileSync(indexPath));
          return;
        }
      }
      reply.status(404).send({ error: 'Not found' });
    });
  }

  // Global error handler — return plain-language messages to clients
  app.setErrorHandler((error, _request, reply) => {
    app.log.error(error);
    const statusCode = error.statusCode ?? 500;
    if (statusCode === 400) {
      reply.status(400).send({ error: error.message });
    } else if (statusCode === 409) {
      reply.status(409).send({ error: error.message });
    } else {
      reply.status(500).send({ error: 'Something went wrong. Please try again.' });
    }
  });

  return app;
}
