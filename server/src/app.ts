import cors from 'cors';
import express from 'express';

export function createApp(clientOrigins: string[] = []) {
  const app = express();

  app.disable('x-powered-by');
  if (clientOrigins.length) {
    app.use('/api', cors({ origin: clientOrigins, methods: ['GET', 'HEAD'] }));
  }

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  return app;
}
